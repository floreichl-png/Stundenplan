#!/usr/bin/env python3
"""
WebUntis -> iCal (.ics)

Liest den persoenlichen Stundenplan ueber die WebUntis-Schnittstelle (JSON-RPC)
und schreibt eine Kalenderdatei, die Apple Kalender abonnieren kann.
Nur Python-Standardbibliothek, keine Zusatzpakete noetig.

Einstellungen ueber Umgebungsvariablen:
  WEBUNTIS_SERVER    z. B. gds2.webuntis.com
  WEBUNTIS_SCHOOL    Schulname, wie er in der Login-Adresse hinter ?school= steht
  WEBUNTIS_USER      Benutzername
  WEBUNTIS_PASSWORD  Passwort
  OUTPUT             Zieldatei (Standard: public/stundenplan.ics)
Optional:
  WEBUNTIS_KLASSE    Klassenname, falls statt des persoenlichen Plans der
                     Klassenplan gewuenscht ist (z. B. bei Eltern-Zugaengen)
  WEEKS_BACK         Wochen rueckwaerts (Standard 1)
  WEEKS_AHEAD        Wochen voraus (Standard 8)
  CALENDAR_NAME      Name des Kalenders (Standard "Stundenplan")
"""
from __future__ import annotations

import datetime as dt
import hashlib
import http.cookiejar
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

TZID = "Europe/Berlin"
KLASSE = 1
MERGE_GAP = dt.timedelta(minutes=15)  # Doppelstunden mit kurzer Pause zusammenfassen

VTIMEZONE = [
    "BEGIN:VTIMEZONE",
    f"TZID:{TZID}",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
]


# ---------------------------------------------------------------- WebUntis ---

class UntisError(Exception):
    def __init__(self, method: str, code, message: str):
        super().__init__(f"{method}: {message} (Code {code})")
        self.code = code


class Untis:
    def __init__(self, server: str, school: str):
        self.url = f"https://{server}/WebUntis/jsonrpc.do?" + urllib.parse.urlencode({"school": school})
        jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    def call(self, method: str, params=None):
        body = json.dumps({
            "id": "1",
            "method": method,
            "params": params if params is not None else {},
            "jsonrpc": "2.0",
        }).encode()
        req = urllib.request.Request(self.url, data=body, headers={
            "Content-Type": "application/json",
            "User-Agent": "stundenplan-ical/1.0",
        })
        with self.opener.open(req, timeout=30) as resp:
            data = json.load(resp)
        if data.get("error"):
            err = data["error"]
            raise UntisError(method, err.get("code"), err.get("message", "unbekannter Fehler"))
        return data.get("result")

    def login(self, user: str, password: str) -> dict:
        return self.call("authenticate", {"user": user, "password": password, "client": "stundenplan-ical"})

    def logout(self) -> None:
        try:
            self.call("logout")
        except Exception:
            pass

    def timetable(self, etype: int, eid: int, start: dt.date, end: dt.date, with_teachers: bool = True):
        fields = ["id", "name", "longname"]
        opts = {
            "element": {"id": eid, "type": etype},
            "startDate": int(start.strftime("%Y%m%d")),
            "endDate": int(end.strftime("%Y%m%d")),
            "showInfo": True,
            "showSubstText": True,
            "showLsText": True,
            "klasseFields": fields,
            "roomFields": fields,
            "subjectFields": fields,
        }
        if with_teachers:
            opts["teacherFields"] = fields
        return self.call("getTimetable", {"options": opts}) or []


def resolve_element(untis: Untis, auth: dict) -> tuple[int, int]:
    klasse = os.environ.get("WEBUNTIS_KLASSE", "").strip()
    if klasse:
        for k in untis.call("getKlassen") or []:
            if str(k.get("name", "")).lower() == klasse.lower():
                return KLASSE, k["id"]
        sys.exit(f"Klasse '{klasse}' wurde in WebUntis nicht gefunden.")
    pid, ptype = auth.get("personId"), auth.get("personType")
    if pid and ptype:
        return ptype, pid
    sys.exit("Zu diesem Zugang gehoert kein persoenlicher Stundenplan. "
             "Bitte WEBUNTIS_KLASSE setzen (z. B. 13a).")


# ------------------------------------------------------------- Umwandlung ---

def parse_date(n) -> dt.date:
    s = str(n)
    return dt.date(int(s[:4]), int(s[4:6]), int(s[6:8]))


def parse_time(n) -> dt.time:
    n = int(n)
    return dt.time(n // 100, n % 100)


def names(items, key: str = "longname") -> list[str]:
    out: list[str] = []
    for it in items or []:
        n = (it.get(key) or it.get("name") or "").strip()
        if n and n not in out:
            out.append(n)
    return out


def to_event(p: dict) -> dict:
    title = ", ".join(names(p.get("su"))) or (p.get("lstext") or "").strip() or "Unterricht"
    rooms = names(p.get("ro"), "name")
    teachers = names(p.get("te"))
    code = p.get("code")  # None, "cancelled" oder "irregular"

    notes: list[str] = []
    if teachers:
        notes.append("Lehrkraft: " + ", ".join(teachers))
    room_changed = teacher_changed = False
    for r in p.get("ro") or []:
        if r.get("orgid") or r.get("orgname"):
            room_changed = True
            if r.get("orgname"):
                notes.append(f"Raumänderung: {r['orgname']} → {r.get('name', '?')}")
    for t in p.get("te") or []:
        if t.get("orgid") or t.get("orgname"):
            teacher_changed = True
            if t.get("orgname"):
                notes.append(f"Vertretung für: {t['orgname']}")
    for key, label in (("substText", "Hinweis"), ("info", "Info"), ("lstext", "Stundentext")):
        v = (p.get(key) or "").strip()
        if v and v != title:
            notes.append(f"{label}: {v}")

    if code == "cancelled":
        summary = f"Entfall: {title}"
    elif p.get("lstype") == "ex":
        summary = f"Prüfung: {title}"
    elif code == "irregular" or room_changed or teacher_changed:
        summary = f"Änderung: {title}"
    else:
        summary = title

    return {
        "date": parse_date(p["date"]),
        "start": parse_time(p["startTime"]),
        "end": parse_time(p["endTime"]),
        "title": title,
        "summary": summary,
        "location": ", ".join(rooms),
        "description": "\n".join(notes),
        "cancelled": code == "cancelled",
    }


def merge(events: list[dict]) -> list[dict]:
    """Doppelstunden und doppelte Eintraege zu einem Termin zusammenfassen."""
    keys = ("summary", "location", "description", "cancelled")
    events = sorted(events, key=lambda e: (e["date"], e["start"], e["summary"], e["location"]))
    out: list[dict] = []
    for e in events:
        merged = False
        for prev in reversed(out):
            if prev["date"] != e["date"]:
                break
            if all(prev[k] == e[k] for k in keys):
                gap = dt.datetime.combine(e["date"], e["start"]) - dt.datetime.combine(prev["date"], prev["end"])
                if gap <= MERGE_GAP:
                    prev["end"] = max(prev["end"], e["end"])
                    merged = True
                break
        if not merged:
            out.append(dict(e))
    return out


# ------------------------------------------------------------------- iCal ---

def esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def fold(line: str) -> str:
    if len(line.encode()) <= 75:
        return line
    parts, cur, limit = [], b"", 75
    for ch in line:
        cb = ch.encode()
        if len(cur) + len(cb) > limit:
            parts.append(cur.decode())
            cur, limit = b"", 74  # Folgezeilen beginnen mit einem Leerzeichen
        cur += cb
    parts.append(cur.decode())
    return "\r\n ".join(parts)


def stamp(d: dt.date, t: dt.time) -> str:
    return dt.datetime.combine(d, t).strftime("%Y%m%dT%H%M%S")


def build_ics(events: list[dict], calname: str, element_key: str) -> str:
    now = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//stundenplan-ical//WebUntis//DE",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        f"X-WR-CALNAME:{esc(calname)}",
        f"X-WR-TIMEZONE:{TZID}",
        "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
        "X-PUBLISHED-TTL:PT1H",
        *VTIMEZONE,
    ]
    for e in events:
        uid_src = f"{element_key}|{e['date']}|{e['start']}|{e['title']}|{e['location']}"
        uid = hashlib.sha1(uid_src.encode()).hexdigest()[:20]
        lines += [
            "BEGIN:VEVENT",
            f"UID:{uid}@stundenplan-ical",
            f"DTSTAMP:{now}",
            f"DTSTART;TZID={TZID}:{stamp(e['date'], e['start'])}",
            f"DTEND;TZID={TZID}:{stamp(e['date'], e['end'])}",
            f"SUMMARY:{esc(e['summary'])}",
        ]
        if e["location"]:
            lines.append(f"LOCATION:{esc(e['location'])}")
        if e["description"]:
            lines.append(f"DESCRIPTION:{esc(e['description'])}")
        if e["cancelled"]:
            lines += ["STATUS:CANCELLED", "TRANSP:TRANSPARENT"]
        else:
            lines.append("STATUS:CONFIRMED")
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "\r\n".join(fold(l) for l in lines) + "\r\n"


# ------------------------------------------------------------------- Ablauf --

def env(name: str, default: str | None = None, required: bool = False) -> str:
    v = os.environ.get(name, default)
    if required and not v:
        sys.exit(f"Fehlende Einstellung: {name}")
    return v or ""


def main() -> None:
    server = env("WEBUNTIS_SERVER", "gds2.webuntis.com")
    school = env("WEBUNTIS_SCHOOL", required=True)
    user = env("WEBUNTIS_USER", required=True)
    password = env("WEBUNTIS_PASSWORD", required=True)
    output = env("OUTPUT", "public/stundenplan.ics")
    weeks_back = int(env("WEEKS_BACK", "1"))
    weeks_ahead = int(env("WEEKS_AHEAD", "8"))
    calname = env("CALENDAR_NAME", "Stundenplan")

    untis = Untis(server, school)
    try:
        auth = untis.login(user, password)
    except UntisError as e:
        sys.exit(f"Anmeldung fehlgeschlagen: {e}\n"
                 "Pruefe Schulname, Benutzername und Passwort. Bei Code -8504 sind "
                 "die Zugangsdaten falsch, bei anderen Codes ist die Schnittstelle "
                 "eventuell von der Schule gesperrt.")
    except urllib.error.URLError as e:
        sys.exit(f"WebUntis-Server nicht erreichbar: {e}")

    raw: list[dict] = []
    ok = failed = 0
    try:
        etype, eid = resolve_element(untis, auth)
        today = dt.date.today()
        first = today - dt.timedelta(days=today.weekday()) - dt.timedelta(weeks=weeks_back)
        with_teachers = True
        for i in range(weeks_back + weeks_ahead + 1):
            ws = first + dt.timedelta(weeks=i)
            we = ws + dt.timedelta(days=6)
            try:
                raw += untis.timetable(etype, eid, ws, we, with_teachers)
                ok += 1
                continue
            except UntisError as e:
                err = e
            if with_teachers:  # manche Schulen geben Schuelern keine Lehrerdaten frei
                with_teachers = False
                try:
                    raw += untis.timetable(etype, eid, ws, we, with_teachers)
                    ok += 1
                    continue
                except UntisError as e:
                    err = e
            print(f"Woche ab {ws:%d.%m.%Y} uebersprungen: {err}")
            failed += 1
    finally:
        untis.logout()

    if ok == 0:
        sys.exit("Es konnte keine einzige Woche abgerufen werden. Die Schule hat den "
                 "Zugriff ueber die Schnittstelle vermutlich gesperrt.")

    events = merge([to_event(p) for p in raw])
    os.makedirs(os.path.dirname(output) or ".", exist_ok=True)
    with open(output, "w", encoding="utf-8", newline="") as f:
        f.write(build_ics(events, calname, f"{etype}-{eid}"))
    print(f"{len(events)} Termine geschrieben ({ok} Wochen abgerufen, {failed} uebersprungen).")


if __name__ == "__main__":
    main()
