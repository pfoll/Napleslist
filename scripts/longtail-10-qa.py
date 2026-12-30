#!/usr/bin/env python3
"""Deterministic QA script for Naples List Long-Tail 10 copy.

Link checks default to a local server. A remote host is used only when
--allow-remote is passed together with --base-url.
"""

import argparse
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}
DEFAULT_BASE_URL = "http://127.0.0.1:3000"
QA_USER_AGENT = "Mozilla/5.0 (NaplesList-QA/1.0)"

COPY_CANDIDATES = [
    Path(os.environ["LONGTAIL_COPY"]) if os.environ.get("LONGTAIL_COPY") else None,
    Path(__file__).resolve().parents[1] / "naples-list-spec" / "longtail-10-copy-2026-12-29.md",
    Path("/workspace/naples-list-spec/longtail-10-copy-2026-12-29.md"),
    Path("/cursor/stores/bot/seo-batches/longtail-10-2026-12-29/longtail-10-copy-2026-12-29.md"),
]

EXPECTED_PAGES = [
    (1, "/guides/mold-inspection-remediation-cost", "Rewrite", 1),
    (2, "/guides/mold-remediation-marco-island", "New", 4),
    (3, "/guides/water-damage-restoration-cost", "Rewrite", 1),
    (4, "/guides/emergency-water-damage-naples-florida", "New", 4),
    (5, "/guides/painting-cost", "Rewrite", 1),
    (6, "/guides/exterior-painting-north-naples", "New", 3),
    (7, "/guides/ac-repair-golden-gate-estates", "New", 3),
    (8, "/services/category/hurricane-shutters", "Rewrite", 1),
    (9, "/guides/hurricane-shutters-marco-island", "New", 3),
    (10, "/guides/impact-windows-doors-cost", "Rewrite", 1),
]

SLOP_WORDS = [
    "delve", "landscape", "navigate", "seamless", "robust",
    "elevate", "unlock", "crucial", "moreover", "furthermore",
    "game-changer", "rest assured",
]

DINING_WORDS = [
    "restaurant", "restaurants", "dining", "cafe", "cafes",
    "bistro", "eatery", "brunch",
]

PRIVACY_WORDS = [
    "briarwood", "patrick", "follen", "gmail.com",
]

FORBIDDEN_LABELS = [
    "vetted", "best", "top rated", "verified pro",
]

REQUIRED_FIELDS = [
    "Slug:", "Page type:", "Title tag", "Meta description",
    "H1", "Quick Answer", "### FAQs", "### Internal Links", "### Sources",
]


def resolve_copy_path() -> Path:
    for candidate in COPY_CANDIDATES:
        if candidate and candidate.is_file():
            return candidate
    searched = ", ".join(str(path) for path in COPY_CANDIDATES if path)
    raise SystemExit(f"Copy file not found. Looked in: {searched}")


def is_local_base(base_url: str) -> bool:
    host = (urlparse(base_url).hostname or "").lower()
    return host in LOCAL_HOSTS


def resolve_base_url(base_url: str, allow_remote: bool) -> str:
    cleaned = base_url.rstrip("/")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise SystemExit(f"Invalid --base-url: {base_url}")
    if is_local_base(cleaned):
        return cleaned
    if not allow_remote:
        raise SystemExit(
            "Refusing to check a remote host. "
            "Start the site with next build && next start, then rerun against localhost. "
            "Pass --allow-remote only when a remote check is intentional."
        )
    return cleaned


def check_url(url: str) -> int:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": QA_USER_AGENT},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Long-tail 10 copy and link QA")
    parser.add_argument(
        "--base-url",
        default=os.environ.get("QA_BASE_URL", DEFAULT_BASE_URL),
        help="Origin to check. Defaults to http://127.0.0.1:3000.",
    )
    parser.add_argument(
        "--allow-remote",
        action="store_true",
        help="Required before any non-localhost --base-url is requested.",
    )
    parser.add_argument(
        "--copy",
        default="",
        help="Optional path to the long-tail copy markdown.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    base_url = resolve_base_url(args.base_url, args.allow_remote)
    copy_path = Path(args.copy) if args.copy else resolve_copy_path()
    text = copy_path.read_text(encoding="utf-8")
    failures = []

    print(f"BASE URL: {base_url}")
    print(f"COPY: {copy_path}")

    em_count = text.count("\u2014")
    en_count = text.count("\u2013")
    dbl_hyphen = text.count("--")
    hr_rules = len(re.findall(r"(?m)^\s*---\s*$", text))
    md_tables = len(re.findall(r"(?m)^\s*\|.+\|\s*$", text))

    print("GLOBAL FORMAT CHECKS:")
    print(f"  em dashes (U+2014): {em_count}")
    print(f"  en dashes (U+2013): {en_count}")
    print(f"  double hyphens (--): {dbl_hyphen}")
    print(f"  horizontal rules (---): {hr_rules}")
    print(f"  markdown table lines: {md_tables}")
    if any([em_count, en_count, dbl_hyphen, hr_rules, md_tables]):
        failures.append("Format invariant failed (dashes, rules, or tables present)")

    lower = text.lower()
    slop_hits = {w: len(re.findall(r"\b" + re.escape(w) + r"\b", lower)) for w in SLOP_WORDS}
    slop_hits = {k: v for k, v in slop_hits.items() if v > 0}
    dining_hits = {w: len(re.findall(r"\b" + re.escape(w) + r"\b", lower)) for w in DINING_WORDS}
    dining_hits = {k: v for k, v in dining_hits.items() if v > 0}
    privacy_hits = {w: len(re.findall(re.escape(w), lower)) for w in PRIVACY_WORDS}
    privacy_hits = {k: v for k, v in privacy_hits.items() if v > 0}
    label_hits = {w: len(re.findall(r"\b" + re.escape(w) + r"\b", lower)) for w in FORBIDDEN_LABELS}
    label_hits = {k: v for k, v in label_hits.items() if v > 0}

    emails = sorted(set(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)))
    bad_emails = [e for e in emails if e.lower() != "hello@napleslist.com"]

    print("GLOBAL CONTENT CHECKS:")
    print(f"  slop word hits: {slop_hits}")
    print(f"  dining word hits: {dining_hits}")
    print(f"  privacy term hits: {privacy_hits}")
    print(f"  forbidden label hits (vetted/best/etc): {label_hits}")
    print(f"  emails found: {emails} (bad: {bad_emails})")
    if slop_hits or dining_hits or privacy_hits or label_hits or bad_emails:
        failures.append("Global content invariant failed")

    parts = re.split(r"(?m)^(?=## PAGE \d+ of 10:)", text)
    page_blocks = [p for p in parts if p.startswith("## PAGE ")]
    print(f"\nPER-PAGE CHECKS (found {len(page_blocks)} of {len(EXPECTED_PAGES)}):")
    if len(page_blocks) != len(EXPECTED_PAGES):
        failures.append(f"Expected {len(EXPECTED_PAGES)} pages, found {len(page_blocks)}")

    for idx, (num, exp_slug, exp_type, exp_faqs) in enumerate(EXPECTED_PAGES):
        if idx >= len(page_blocks):
            continue
        blk = page_blocks[idx]
        first_line = blk.splitlines()[0]
        words = len(blk.split())

        ok_slug = (exp_slug in first_line) and (f"**Slug:** {exp_slug}" in blk)
        ok_type = f"**Page type:** {exp_type}" in blk
        missing_fields = [f for f in REQUIRED_FIELDS if f not in blk]
        faq_headings = re.findall(r"(?m)^#### .+$", blk)
        ok_faqs = len(faq_headings) == exp_faqs

        qa_matches = re.findall(r"(?m)^> (.+)$", blk)
        qa_words = len(qa_matches[0].split()) if qa_matches else 0
        ok_qa = 40 <= qa_words <= 65

        status = "PASS" if (ok_slug and ok_type and not missing_fields and ok_faqs and ok_qa) else "FAIL"
        print(f"  Page {num:2d} ({exp_type:7s}) {exp_slug}: {words} words | FAQs={len(faq_headings)}/{exp_faqs} | QA={qa_words}w | {status}")
        if status == "FAIL":
            failures.append(
                f"Page {num} failed: ok_slug={ok_slug}, ok_type={ok_type}, missing={missing_fields}, faqs={len(faq_headings)}/{exp_faqs}, qa_words={qa_words}"
            )

    print(f"  TOTAL WORDS (full file): {len(text.split())}")

    rel_links = set(re.findall(r"\((/(?:guides|services|neighborhoods)[^)\s]*)\)", text))
    bare_links = set(re.findall(r"(?m)^\* (/(?:guides|services|neighborhoods)[^\s]*)", text))
    abs_links = set(re.findall(r"https://napleslist\.com(/[^\s)\],]*)", text))
    new_slugs = {slug for _, slug, page_type, _ in EXPECTED_PAGES if page_type == "New"}
    all_internal = sorted(rel_links | bare_links | abs_links | new_slugs)

    print(f"\nINTERNAL LINK CHECKS ({len(all_internal)} paths on {base_url}):")
    bad_links = []
    for path in all_internal:
        url = base_url + path
        code = check_url(url)
        if code != 200:
            bad_links.append((path, code))
            print(f"  FAIL {code} {url}")
    print(f"  Links returning HTTP 200: {len(all_internal) - len(bad_links)}/{len(all_internal)}")
    if bad_links:
        failures.append(f"Non-200 internal links: {bad_links}")

    print("\nOVERALL RESULT:", "PASS" if not failures else f"FAIL ({len(failures)} issue(s))")
    for failure in failures:
        print("  -", failure)
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
