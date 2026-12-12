#!/usr/bin/env python3
"""
Erzeugt Test-Kalender im exakt gleichen Format wie untis_ical.py (gleiche Funktionen
to_event, merge, exam_dict, build_ics). Die Daten sind frei erfunden, damit die Tests
des Dashboards gegen das echte Feed-Format laufen, ohne persoenliche Daten zu nutzen.

Aufruf (im Repository-Stamm):  python3 dashboard/tools/sample_feed.py
Ergebnis: dashboard/tests/fixtures/sample.ics und sample-arbeiten.ics
"""
from __future__ import annotations

import datetime as dt
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True  # keine __pycache__-Ordner im Repository
import untis_ical as u  # noqa: E402

OUT = os.path.join(ROOT, "dashboard", "tests", "fixtures")


def su(name: str, long: str) -> list[dict]:
    return [{"name": name, "longname": long}]


def ro(name: str, org: str | None = None) -> list[dict]:
    r = {"name": name, "longname": name}
    if org:
        r["orgname"] = org
        r["orgid"] = 99
    return [r]


def te(name: str, org: str | None = None) -> list[dict]:
    t = {"name": name[:3], "longname": name}
    if org:
        t["orgname"] = org
        t["orgid"] = 98
    return [t]


def period(date: str, start: int, end: int, subject, room, teacher, **extra) -> dict:
    p = {"date": int(date), "startTime": start, "endTime": end, "su": subject, "ro": room, "te": teacher}
    p.update(extra)
    return p


RAW = [
    # Montag 14.12.2026 – Doppelstunde Mathe, Entfall Englisch, Raumaenderung Deutsch, Spanisch
    period("20261214", 745, 830, su("M", "Mathematik"), ro("R204"), te("Müller")),
    period("20261214", 830, 915, su("M", "Mathematik"), ro("R204"), te("Müller")),
    period("20261214", 935, 1020, su("E", "Englisch"), ro("R110"), te("Weber"), code="cancelled"),
    period("20261214", 1020, 1105, su("D", "Deutsch"), ro("B07", org="A12"), te("Schmidt")),
    period("20261214", 1125, 1210, su("Spa", "Spanisch"), ro("R015"), te("García")),
    # Dienstag 15.12.2026 – Global Studies wird dienstags ausgeblendet, Sport mit Vertretung
    period("20261215", 745, 830, su("Ph", "Physik"), ro("NW1"), te("Klein")),
    period("20261215", 830, 915, su("Ph", "Physik"), ro("NW1"), te("Klein")),
    period("20261215", 935, 1020, su("GlobS", "Global Studies"), ro("R301"), te("Brown")),
    period("20261215", 1125, 1210, su("Sp", "Sport"), ro("Halle"), te("Wolf", org="Lang"),
           substText="Treffpunkt Halle 2"),
    # Mittwoch 16.12.2026
    period("20261216", 745, 830, su("M", "Mathematik"), ro("R204"), te("Müller")),
    period("20261216", 830, 915, su("G", "Geschichte"), ro("R220"), te("Hoffmann"), info="Referate"),
    # Donnerstag 17.12.2026 – Mathe-Stunde zur Zeit der Arbeit faellt im Feed weg
    period("20261217", 745, 830, su("D", "Deutsch"), ro("A12"), te("Schmidt")),
    period("20261217", 935, 1020, su("M", "Mathematik"), ro("R204"), te("Müller")),
    period("20261217", 1020, 1105, su("M", "Mathematik"), ro("R204"), te("Müller")),
    # Freitag 18.12.2026
    period("20261218", 745, 830, su("Ch", "Chemie"), ro("NW2"), te("Fischer"), code="irregular"),
    period("20261218", 830, 915, su("Bio", "Biologie"), ro("NW3"), te("Becker")),
    # Sommerzeit-Pruefung: Montag 14.06.2027 08:00 (MESZ)
    period("20270614", 800, 845, su("M", "Mathematik"), ro("R204"), te("Müller")),
]

EXAMS = [
    u.exam_dict(dt.date(2026, 12, 17), dt.time(9, 35), dt.time(11, 5), "Mathematik", "R204",
                ["Analysis, Kapitel 3", "Lehrkraft: Müller"], kind="Klassenarbeit"),
    u.exam_dict(dt.date(2027, 1, 12), None, None, "Englisch", "", ["Vokabeltest"], kind="Test"),
    u.exam_dict(dt.date(2026, 12, 18), dt.time(7, 45), dt.time(8, 30), "Chemie", "NW2", [],
                cancelled=True, kind="Klausur"),
]


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    lessons = [e for e in (u.to_event(p) for p in RAW) if not e["excluded"]]
    lessons = u.merge(u.drop_exam_lessons(lessons, EXAMS))
    lessons.sort(key=lambda e: (e["date"], e["start"], e["summary"]))
    with open(os.path.join(OUT, "sample.ics"), "w", encoding="utf-8", newline="") as f:
        f.write(u.build_ics(lessons, "Stundenplan", "5-4711"))
    exams = sorted(EXAMS, key=lambda e: (e["date"], e["start"]))
    with open(os.path.join(OUT, "sample-arbeiten.ics"), "w", encoding="utf-8", newline="") as f:
        f.write(u.build_ics(exams, "Stundenplan – Arbeiten", "5-4711-ex"))
    print(f"{len(lessons)} Stunden, {len(exams)} Arbeiten → {OUT}")


if __name__ == "__main__":
    main()
