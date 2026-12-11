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

import base64
import datetime as dt
import hashlib
import http.cookiejar
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

TZID = "Europe/Berlin"
KLASSE = 1
MERGE_GAP = dt.timedelta(minutes=15)  # Doppelstunden mit kurzer Pause zusammenfassen

# ------------------------------------------------- Persoenliche Anpassungen ---
# Fachnamen umbenennen: (Textteil im Fachnamen, neuer Name). Erster Treffer gilt.
# Geprueft wird der lange Fachname und das Kuerzel (z. B. "Spa").
RENAME = [
    ("mathe", "Mathe"),
    ("deutsch", "Deutsch"),
    ("spa", "😡 Spanisch GRR 😡"),
]
# Stunden ausblenden: (Textteil in Fachname oder Kuerzel, Wochentag 0=Mo ... 4=Fr, None = jeden Tag)
EXCLUDE = [
    ("glob", 1),  # Global Studies (Kuerzel GlobS) am Dienstag, die Stunde gilt nicht fuer mich
]
EXAM_PREFIX = "📝 Arbeit"          # so erscheinen Arbeiten im Kalender
EXAM_ALARMS = ["-P2D"]            # Erinnerung 2 Tage vor jeder Arbeit
NOTIFY_DAYS_AHEAD = 14            # Push bei Ausfall nur fuer die naechsten 14 Tage
WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]


def nice_subject(name: str, short: str = "") -> str:
    for pattern, new in RENAME:
        if pattern in name.lower() or (short and pattern in short.lower()):
            return new
    return name or short


def is_excluded(raw_names: list[str], date: dt.date) -> bool:
    for pattern, weekday in EXCLUDE:
        if any(pattern in n.lower() for n in raw_names) and (weekday is None or date.weekday() == weekday):
            return True
    return False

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
        self.base = f"https://{server}/WebUntis"
        self.url = f"{self.base}/jsonrpc.do?" + urllib.parse.urlencode({"school": school})
        jar = http.cookiejar.CookieJar()
        # Cookie, mit dem die Web-App die Schule kennzeichnet (wird fuer /api/rest benoetigt)
        jar.set_cookie(http.cookiejar.Cookie(
            0, "schoolname", '"_' + base64.b64encode(school.encode()).decode() + '"', None, False,
            server, False, False, "/", True, True, None, False, None, None, {}))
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

    def bearer_token(self) -> str:
        """Sitzungsgebundener Schluessel, den neuere WebUntis-Versionen fuer /api verlangen."""
        req = urllib.request.Request(self.base + "/api/token/new",
                                     headers={"User-Agent": "stundenplan-ical/1.0"})
        with self.opener.open(req, timeout=30) as resp:
            return resp.read().decode().strip().strip('"')

    def get_json(self, path: str, params: dict, token: str = ""):
        url = self.base + path + "?" + urllib.parse.urlencode(params)
        headers = {"Accept": "application/json", "User-Agent": "stundenplan-ical/1.0"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        req = urllib.request.Request(url, headers=headers)
        with self.opener.open(req, timeout=30) as resp:
            return json.load(resp)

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


# --------------------------------------------------------------- Arbeiten ---

def ymd(d: dt.date) -> int:
    return int(d.strftime("%Y%m%d"))


def plain(items) -> list[str]:
    out = []
    for i in items or []:
        n = i if isinstance(i, str) else (i.get("longname") or i.get("longName") or i.get("name") or "")
        n = str(n).strip()
        if n and n not in out:
            out.append(n)
    return out


def exam_dict(date: dt.date, start: dt.time | None, end: dt.time | None, subject: str,
              rooms: str, notes: list[str], cancelled: bool = False, kind: str = "") -> dict:
    allday = start is None or end is None
    subject = nice_subject(subject)
    if kind:
        notes = [kind] + [n for n in notes if n != kind]
    return {
        "date": date,
        "start": dt.time(0, 0) if allday else start,
        "end": dt.time(0, 0) if allday else end,
        "allday": allday,
        "subject": subject,
        "title": f"Arbeit|{subject}",
        "summary": ("Entfall: " if cancelled else "") + f"{EXAM_PREFIX}: {subject}",
        "location": rooms,
        "description": "\n".join(n for n in notes if n),
        "cancelled": cancelled,
        "alarms": [] if cancelled else list(EXAM_ALARMS),
        "exam": True,
    }


def make_exam(date, start, end, kind: str, subject: str, rooms: str, notes: list[str]) -> dict:
    has_time = bool(start) and bool(end)
    return exam_dict(parse_date(date), parse_time(start) if has_time else None,
                     parse_time(end) if has_time else None, subject, rooms, notes, kind=kind)


def rest_exam_event(x: dict) -> dict:
    """Eintrag vom Typ EXAM aus /api/rest/view/v1/timetable/entries umwandeln."""
    found: dict[str, list[str]] = {}
    for k, v in x.items():
        if k.startswith("position") and isinstance(v, list):
            for slot in v:
                cur = (slot or {}).get("current") or {}
                long_, short = (cur.get("longName") or "").strip(), (cur.get("shortName") or "").strip()
                n = nice_subject(long_, short) if cur.get("type") == "SUBJECT" else (long_ or short)
                if n and n not in found.setdefault(cur.get("type", ""), []):
                    found[cur.get("type", "")].append(n)
    subject = ", ".join(found.get("SUBJECT", [])) or "Arbeit"
    rooms = [r for r in (", ".join(found.get("ROOM", [])),) if r]
    # Raumkuerzel statt "Klassenraum" bevorzugen
    short_rooms = []
    for k, v in x.items():
        if k.startswith("position") and isinstance(v, list):
            for slot in v:
                cur = (slot or {}).get("current") or {}
                if cur.get("type") == "ROOM" and cur.get("shortName") and cur["shortName"] not in short_rooms:
                    short_rooms.append(cur["shortName"])
    notes = []
    info = (x.get("lessonInfo") or "").strip()
    if info:
        notes.append(info)
    for t in x.get("texts") or []:
        txt = (t.get("text") or "").strip()
        if txt and txt not in notes:
            notes.append(txt)
    for key in ("lessonText", "substitutionText", "notesAll"):
        txt = (x.get(key) or "").strip()
        if txt and txt not in notes:
            notes.append(txt)
    if found.get("TEACHER"):
        notes.append("Lehrkraft: " + ", ".join(found["TEACHER"]))
    start = dt.datetime.fromisoformat(x["duration"]["start"])
    end = dt.datetime.fromisoformat(x["duration"]["end"])
    return exam_dict(start.date(), start.time(), end.time(), subject,
                     ", ".join(short_rooms) or (rooms[0] if rooms else ""), notes,
                     cancelled=x.get("status") == "CANCELLED")


def fetch_exams_rest(untis: Untis, etype: int, eid: int, start: dt.date, end: dt.date) -> list[dict]:
    """Arbeiten aus dem Stundenplan der Web-App lesen (dort gelb markiert)."""
    rtype = {5: "STUDENT", KLASSE: "CLASS"}.get(etype, "STUDENT")
    token = untis.bearer_token()
    out, seen = [], set()
    day = start
    while day <= end:
        week_end = min(day + dt.timedelta(days=6), end)
        data = untis.get_json("/api/rest/view/v1/timetable/entries", {
            "start": day.isoformat(), "end": week_end.isoformat(), "format": 3,
            "resourceType": rtype, "resources": eid, "periodTypes": "",
            "timetableType": "MY_TIMETABLE" if rtype == "STUDENT" else "STANDARD",
            "layout": "START_TIME",
        }, token)
        for d in data.get("days") or []:
            for key in ("gridEntries", "dayEntries", "backEntries"):
                for x in d.get(key) or []:
                    if not isinstance(x, dict) or x.get("type") != "EXAM":
                        continue
                    ident = (tuple(x.get("ids") or []), x.get("duration", {}).get("start"))
                    if ident in seen:
                        continue
                    seen.add(ident)
                    out.append(rest_exam_event(x))
        day = week_end + dt.timedelta(days=1)
    return out


def fetch_exams(untis: Untis, etype: int, eid: int, start: dt.date, end: dt.date) -> tuple[list[dict], str]:
    """Arbeiten abrufen: zuerst aus dem Stundenplan der Web-App, dann ueber die
    Pruefungs-Schnittstellen (bei vielen Schulen fuer Schueler gesperrt)."""
    errors = []
    try:
        return fetch_exams_rest(untis, etype, eid, start, end), "Web-Stundenplan"
    except Exception as e:
        errors.append(f"Web-Stundenplan: {e}")
    params = {"startDate": ymd(start), "endDate": ymd(end), "klasseId": -1, "withGrades": "false"}
    if etype == 5:
        params["studentId"] = eid
    elif etype == KLASSE:
        params["klasseId"] = eid
    try:
        try:
            data = untis.get_json("/api/exams", params)
        except urllib.error.HTTPError as e:
            if e.code not in (401, 403):
                raise
            data = untis.get_json("/api/exams", params, untis.bearer_token())
        exams = (data.get("data") or {}).get("exams") if isinstance(data, dict) else None
        if exams is not None:
            out = []
            for x in exams:
                subject = (x.get("subject") or x.get("name") or "Arbeit").strip()
                notes = []
                if x.get("name") and x["name"].strip() != subject:
                    notes.append(x["name"].strip())
                if plain(x.get("teachers")):
                    notes.append("Lehrkraft: " + ", ".join(plain(x.get("teachers"))))
                if (x.get("text") or "").strip():
                    notes.append(x["text"].strip())
                out.append(make_exam(x.get("examDate"), x.get("startTime"), x.get("endTime"),
                                     (x.get("examType") or "Arbeit").strip(), subject,
                                     ", ".join(plain(x.get("rooms"))), notes))
            return out, "Web-API"
        keys = ", ".join(list(data)[:5]) if isinstance(data, dict) else type(data).__name__
        errors.append(f"Web-API: unerwartete Antwort ({keys})")
    except Exception as e:
        errors.append(f"Web-API: {e}")

    try:
        subjects = {s["id"]: (s.get("longName") or s.get("name")) for s in untis.call("getSubjects") or []}
        out = []
        for t in untis.call("getExamTypes") or []:
            kind = (t.get("longName") or t.get("name") or "Arbeit").strip()
            for x in untis.call("getExams", {"examTypeId": t["id"], "startDate": ymd(start),
                                             "endDate": ymd(end)}) or []:
                if etype == 5 and x.get("students") and eid not in x["students"]:
                    continue
                if etype == KLASSE and x.get("classes") and eid not in x["classes"]:
                    continue
                out.append(make_exam(x.get("date"), x.get("startTime"), x.get("endTime"), kind,
                                     subjects.get(x.get("subject"), "Arbeit"), "", []))
        return out, "JSON-RPC"
    except Exception as e:
        errors.append(f"JSON-RPC: {e}")
    raise RuntimeError(" | ".join(errors))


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
    raw_subjects = names(p.get("su")) + names(p.get("su"), "name")
    subjects: list[str] = []
    for s in p.get("su") or []:
        n = nice_subject((s.get("longname") or "").strip(), (s.get("name") or "").strip())
        if n and n not in subjects:
            subjects.append(n)
    title = ", ".join(subjects) or (p.get("lstext") or "").strip() or "Unterricht"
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

    date = parse_date(p["date"])
    return {
        "date": date,
        "start": parse_time(p["startTime"]),
        "end": parse_time(p["endTime"]),
        "subject": title,
        "title": title,
        "summary": summary,
        "location": ", ".join(rooms),
        "description": "\n".join(notes),
        "cancelled": code == "cancelled",
        "excluded": is_excluded(raw_subjects, date),
    }


def drop_exam_lessons(events: list[dict], exams: list[dict]) -> list[dict]:
    """Stunde entfernen, wenn zur gleichen Zeit eine Arbeit im selben Fach eingetragen ist."""
    out = []
    for e in events:
        covered = any(
            x["date"] == e["date"] and not x.get("allday") and not x["cancelled"]
            and x["subject"] == e["subject"] and x["start"] < e["end"] and e["start"] < x["end"]
            for x in exams)
        if not covered:
            out.append(e)
    return out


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


def event_uid(e: dict, element_key: str) -> str:
    uid_src = f"{element_key}|{e['date']}|{e['start']}|{e['title']}|{e['location']}"
    return hashlib.sha1(uid_src.encode()).hexdigest()[:20] + "@stundenplan-ical"


# ------------------------------------------------------- Push bei Ausfall ---

def previous_states(url: str) -> dict[str, str] | None:
    """UID -> STATUS aus dem zuletzt veroeffentlichten Kalender."""
    try:
        url = urllib.parse.quote(url, safe=":/?=&%")  # Umlaute im FEED_TOKEN zulassen
        req = urllib.request.Request(url, headers={"User-Agent": "stundenplan-ical/1.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            text = resp.read().decode("utf-8")
    except Exception as e:
        print(f"Vorheriger Kalender nicht lesbar, keine Ausfall-Benachrichtigung in diesem Lauf ({e}).")
        return None
    text = text.replace("\r\n ", "").replace("\n ", "")
    states: dict[str, str] = {}
    uid = status = None
    for line in text.splitlines():
        if line == "BEGIN:VEVENT":
            uid = status = None
        elif line.startswith("UID:"):
            uid = line[4:]
        elif line.startswith("STATUS:"):
            status = line[7:]
        elif line == "END:VEVENT" and uid:
            states[uid] = status or ""
    return states


def notify(topic: str, title: str, message: str) -> None:
    body = json.dumps({"topic": topic, "title": title, "message": message,
                       "priority": 5, "tags": ["warning"]}).encode()
    req = urllib.request.Request("https://ntfy.sh/", data=body, headers={
        "Content-Type": "application/json", "User-Agent": "stundenplan-ical/1.0"})
    with urllib.request.urlopen(req, timeout=20):
        pass


def announce_cancellations(events: list[dict], element_key: str, prev: dict[str, str] | None,
                           topic: str) -> None:
    if not topic or prev is None:
        return
    now = dt.datetime.now(ZoneInfo(TZID)).replace(tzinfo=None)
    limit = now.date() + dt.timedelta(days=NOTIFY_DAYS_AHEAD)
    new = [e for e in events
           if e["cancelled"] and prev.get(event_uid(e, element_key)) != "CANCELLED"
           and dt.datetime.combine(e["date"], e["end"]) > now and e["date"] <= limit]
    for e in new[:5]:
        what = e["summary"].removeprefix("Entfall: ")
        when = f"{WEEKDAYS[e['date'].weekday()]} {e['date']:%d.%m.}, {e['start']:%H:%M}–{e['end']:%H:%M}"
        details = "\n".join(x for x in (when, e["description"]) if x)
        try:
            notify(topic, f"Fällt aus: {what}", details)
        except Exception as ex:
            print(f"Push-Nachricht fehlgeschlagen: {ex}")
    if len(new) > 5:
        try:
            notify(topic, f"Weitere {len(new) - 5} Stunden fallen aus", "Details im Kalender.")
        except Exception as ex:
            print(f"Push-Nachricht fehlgeschlagen: {ex}")
    print(f"{len(new)} neue Ausfälle gemeldet.")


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
        lines += ["BEGIN:VEVENT", f"UID:{event_uid(e, element_key)}", f"DTSTAMP:{now}"]
        if e.get("allday"):
            lines += [
                f"DTSTART;VALUE=DATE:{e['date']:%Y%m%d}",
                f"DTEND;VALUE=DATE:{e['date'] + dt.timedelta(days=1):%Y%m%d}",
            ]
        else:
            lines += [
                f"DTSTART;TZID={TZID}:{stamp(e['date'], e['start'])}",
                f"DTEND;TZID={TZID}:{stamp(e['date'], e['end'])}",
            ]
        lines.append(f"SUMMARY:{esc(e['summary'])}")
        if e["location"]:
            lines.append(f"LOCATION:{esc(e['location'])}")
        if e["description"]:
            lines.append(f"DESCRIPTION:{esc(e['description'])}")
        if e["cancelled"]:
            lines += ["STATUS:CANCELLED", "TRANSP:TRANSPARENT"]
        else:
            lines.append("STATUS:CONFIRMED")
        for trigger in e.get("alarms") or []:
            lines += ["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{esc(e['summary'])}",
                      f"TRIGGER:{trigger}", "END:VALARM"]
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

    exams_output = env("OUTPUT_EXAMS", "")
    exams: list[dict] = []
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

        if env("WITH_EXAMS", "1") == "1":
            try:
                exam_end = today + dt.timedelta(days=180)
                try:
                    sy = untis.call("getCurrentSchoolyear") or {}
                    if sy.get("endDate"):
                        exam_end = parse_date(sy["endDate"])
                except Exception:
                    pass
                exams, source = fetch_exams(untis, etype, eid, first, exam_end)
                print(f"{len(exams)} Arbeiten gefunden (Quelle: {source}).")
            except Exception as e:
                print(f"Arbeiten konnten nicht abgerufen werden: {e}")
    finally:
        untis.logout()

    if ok == 0:
        sys.exit("Es konnte keine einzige Woche abgerufen werden. Die Schule hat den "
                 "Zugriff ueber die Schnittstelle vermutlich gesperrt.")

    all_lessons = [to_event(p) for p in raw]
    for _, new in RENAME:
        n = sum(1 for e in all_lessons if new in e["title"])
        print(f"Umbenannt zu '{new}': {n} Einzelstunden")
    lessons = [e for e in all_lessons if not e["excluded"]]
    hidden = len(all_lessons) - len(lessons)
    # Arbeiten stehen im eigenen Kalender (eigene Farbe); die Stunde zur gleichen Zeit
    # wird hier entfernt, damit nichts doppelt erscheint.
    lessons = merge(drop_exam_lessons(lessons, exams))
    events = sorted(lessons, key=lambda e: (e["date"], e["start"], e["summary"]))
    key = f"{etype}-{eid}"

    prev_url = env("PREVIOUS_FEED_URL", "")
    topic = env("NTFY_TOPIC", "")
    if topic and env("NTFY_TEST", "") == "true":
        try:
            notify(topic, "Test: Stundenplan-Kalender",
                   "Push-Nachrichten funktionieren ✅ So meldet sich der Kalender, wenn eine Stunde ausfällt.")
            print("Test-Nachricht an ntfy gesendet.")
        except Exception as ex:
            print(f"Test-Nachricht fehlgeschlagen: {ex}")
    elif env("NTFY_TEST", "") == "true":
        print("Test-Nachricht nicht moeglich: Secret NTFY_TOPIC fehlt.")
    if topic and prev_url:
        announce_cancellations(events, key, previous_states(prev_url), topic)

    os.makedirs(os.path.dirname(output) or ".", exist_ok=True)
    with open(output, "w", encoding="utf-8", newline="") as f:
        f.write(build_ics(events, calname, key))
    print(f"{len(events)} Stunden geschrieben ({ok} Wochen abgerufen, {failed} uebersprungen, "
          f"{hidden} ausgeblendete Einzelstunden); {len(exams)} Arbeiten im eigenen Kalender.")

    if exams_output:
        exams.sort(key=lambda e: (e["date"], e["start"]))
        os.makedirs(os.path.dirname(exams_output) or ".", exist_ok=True)
        with open(exams_output, "w", encoding="utf-8", newline="") as f:
            f.write(build_ics(exams, f"{calname} – Arbeiten", f"{etype}-{eid}-ex"))


if __name__ == "__main__":
    main()
