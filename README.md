# EFTA Recovery

**All 461 "deleted" Epstein files are recoverable. Every single one.**

The Department of Justice removed 461 documents from the public [EFTA index](https://www.justice.gov/epstein) — files released under the Epstein Files Transparency Act (PL 118-299). These files now return "page not found" errors, as documented on [Tommy Carstensen's deletion tracker](https://tommycarstensen.com/epstein/deleted.html).

We built a verification tool and tested every one.

- **394 files** were re-uploaded to DOJ's Amazon S3 storage — but never re-linked to the public index
- **67 files** were genuinely purged from S3 — but all 67 were cached by the [Wayback Machine](https://web.archive.org) before deletion
- **0 files** are unrecoverable

## What Happened (In Plain English)

Imagine the DOJ runs a public library. The Epstein files are books on the shelves. There's a card catalog at the front desk so people can find them.

The DOJ announced they removed 461 books.

What they actually did was pull the cards from the catalog. Most of the books (394) are still on the shelves, in the same place, with the same call numbers. If you walk to the right shelf, they're sitting right there.

Then we checked the timestamps — like a checkout stamp inside each book — and found something unexpected. Those 394 books weren't left behind by accident. **Someone put them back on the shelves on three specific nights**, but never put the cards back in the catalog. They restocked the library in the dark and told nobody.

The 67 books they actually removed from the shelves? Those were the victim interviews, the police reports, and the internal emails about the plea deal. The Internet Archive had already photographed every page.

We didn't break into the library. We didn't pick any locks. We walked in the front door during business hours and checked which shelves still had books on them.

## Key Findings

### The Results

| Status | Count | Meaning |
|--------|-------|---------|
| **Still on DOJ server** | **394** | Re-uploaded to storage, not re-linked to public index |
| **Deleted from DOJ server** | **67** | Genuinely removed from storage |
| **Cached by Internet Archive** | **67 of 67** | All deleted files preserved by Wayback Machine |
| **Unrecoverable** | **0** | Every file can be obtained |

### The Re-Upload Timeline

This is the most significant finding. The 394 files were not "left behind" — they were **put back** on S3 in three batches, correlated with press coverage:

| Date | Time | Files | Event the day before |
|------|------|-------|---------------------|
| **Feb 19, 2026** | 11:00 PM UTC | **316 files** | Sollenberger reports DOJ removed FBI interview records (Feb 18) |
| **Feb 24, 2026** | 3:00 AM UTC | **1 file** | NPR and CNN publish stories on missing pages (Feb 24) |
| **Feb 27, 2026** | 2:00 AM, 6:00 PM UTC | **77 files** | Continued press scrutiny |

**Zero files have timestamps from the original January 30 release.** Every one of the 394 was uploaded after the deletions were reported. Someone with AWS credentials is selectively restoring files to S3 storage without updating the public-facing website.

The Feb 19 batch was mostly small files (156 under 60 KB — likely redacted single pages). The Feb 27 batch was the heavy ones — 61 of 77 files over 500 KB, totaling 1.5 GB of substantial documents. Someone uploaded the small stuff first and came back for the big documents later.

### The 67 Truly Deleted Files

The 67 files that were genuinely purged from S3 received different treatment from the 394. Text extraction (without rendering images) reveals these include:

- **FBI 302 witness interviews** — including interviews conducted at FBI New York (2008)
- **A witness declaration regarding Trump** — *"I personally witnessed Defendant Trump telling the Plaintiff that she shou..."*
- **Palm Beach Police Department Incident Report** — the original police report
- **Internal DOJ/FBI emails** — prosecutor Ann Marie Villafana and FBI agent Jason Richards discussing the NPA plea deal in 2008
- **Victim notification logs** — DOJ letter enclosing confidential victim contact information
- **FBI case summary** — *"Case Number: 50D-NY-3027571 Case Summary: Child Sex Trafficking investigation"*
- **Financial records** — Deutsche Bank authorizations, First Bank Virgin Islands records, MassMutual life insurance policies

The 394 files left on S3 are primarily media clips, single-page redacted scans, emails, and financial receipts. **The most sensitive material got the hardest delete.**

All 67 were cached by the Wayback Machine on **January 31, 2026** — one day after the EFTA release — before the DOJ purged them.

### Clarification: "53 Pages" vs. "67 Files"

These are different findings measuring different things:

| Claim | What it is | Source |
|-------|-----------|--------|
| **53 pages** | Pages *never published* — found via Bates stamp gaps in documents that do exist | [Roger Sollenberger](https://sollenbergerrc.substack.com/) (Feb 15), amplified by [NPR](https://www.npr.org/2026/02/24/nx-s1-5723968/epstein-files-trump-accusation-maxwell) (Feb 24) |
| **90+ records** | FBI 302 interview memos listed in Maxwell evidence log but absent from DOJ site | [CNN](https://edition.cnn.com/2026/02/24/us/epstein-files-trump-accuser-missing-files-invs) (Feb 24) |
| **461 files** | EFTA PDFs returning HTTP 404 from DOJ website | [Tommy Carstensen](https://tommycarstensen.com/epstein/deleted.html) |
| **67 files** | EFTA PDFs genuinely purged from S3 storage (this project) | This tool |
| **394 files** | EFTA PDFs re-uploaded to S3 but not re-linked to public index (this project) | This tool |

The "53 pages" were never uploaded to the DOJ website at all — they were identified through gaps in sequential Bates stamp numbers. They don't have EFTA file numbers. Recovering those requires a congressional subpoena or FOIA request.

## Verify It Yourself

### Option 1: No tools needed — just curl (one command)

You don't need to install anything. Open a terminal (Mac/Linux) or PowerShell (Windows 10+) and run:

```bash
curl -s -o /dev/null -w "%{http_code}" -H "Cookie: justiceGovAgeVerified=true" "https://www.justice.gov/epstein/files/DataSet%209/EFTA00039421.pdf"
```

> The cookie is equivalent to clicking "I am 18" on the DOJ's age warning page. It is not a login or password — the DOJ requires it for all Epstein file downloads.

If it prints `200`, the file is on the DOJ's server right now. The DOJ says it's deleted. It isn't.

Try a file that was genuinely purged for comparison:

```bash
curl -s -o /dev/null -w "%{http_code}" -H "Cookie: justiceGovAgeVerified=true" "https://www.justice.gov/epstein/files/DataSet%209/EFTA00120676.pdf"
```

That one prints `404`. It was actually deleted from the server. (But the Wayback Machine has it — see below.)

To check the re-upload timestamp on any accessible file:

```bash
curl -sI -H "Cookie: justiceGovAgeVerified=true" "https://www.justice.gov/epstein/files/DataSet%209/EFTA00039421.pdf" | grep -i last-modified
```

The date will be after February 19, 2026 — not the original January 30 release date.

### Option 2: Run the full check (Node.js)

To check all 461 files systematically:

```bash
# Requires Node.js 18+
git clone https://github.com/EFTA-Recovery/EFTA-Recovery.git
cd EFTA-Recovery
node tool/efta-verify.mjs --limit 10 --verbose   # Test with 10 files first
node tool/efta-verify.mjs                         # Check all 461
node tool/efta-verify.mjs --download              # Download accessible files
```

The tool takes about 10 minutes (rate-limited to be respectful to DOJ servers). It produces a JSON report and a human-readable summary.

### Option 3: Just click (Wayback Machine)

The 67 genuinely-deleted files are cached on the Wayback Machine. All 67 Wayback URLs are in [`results/wayback-recovery-results.json`](results/wayback-recovery-results.json). Every snapshot is dated January 31, 2026 — one day after the EFTA release, before the DOJ purged them.

**Content warning:** Some of these files may contain unredacted victim information or sensitive images. The DOJ was required to redact this material before publication and [in some cases failed to do so](https://www.cnn.com/2026/02/26/politics/epstein-photos-redacted-nudes). Exercise caution before opening any file.

No API keys, no authentication, no special access required. Everything above uses public URLs on US government infrastructure.

## How It Works

1. The DOJ serves EFTA files from Amazon S3 behind a content advisory age gate
2. The age gate sets a cookie (`justiceGovAgeVerified=true`) — this is not authentication
3. The DOJ "deleted" files by removing them from the Drupal CMS index
4. Drupal redirects *all* URLs under `/epstein/files/` to the age gate — even fabricated EFTA numbers — so the redirect tells you nothing about whether a file is indexed
5. After the cookie, S3 either has the file (HTTP 200) or doesn't (HTTP 404)
6. This tool checks each known-deleted EFTA number and records what S3 returns

### S3 Forensics

- **Versioning:** Disabled (`x-amz-version-id: null`). No old versions of deleted objects exist to recover.
- **404 handling:** Akamai CDN intercepts S3 404 responses and substitutes a generic Drupal error page. The 404s contain zero S3 headers — requests for deleted files never visibly reach S3.
- **Upload pattern:** ETags show AWS CLI multipart uploads (~8 MB part sizes). Multiple files share identical `last-modified` timestamps, confirming batch operations.
- **Write access:** Akamai blocks PUT/DELETE methods (501 Not Implemented). All write operations require direct AWS credentials.
- **CORS:** Disabled on the S3 bucket.

### Infrastructure

| Layer | Technology | Role |
|-------|-----------|------|
| Frontend | Drupal 10 (nginx) | CMS, age gate, file index |
| CDN | Akamai | Bot protection (main page only), URL rewriting, caching |
| Storage | Amazon S3 | PDF file storage (AES256 server-side encryption) |

Akamai strips `/epstein/files/` from the path before forwarding to S3. Bot protection (QueueIT) applies to the main `/epstein` page but **not** to direct file URLs.

## Project Structure

```
EFTA-Recovery/
  tool/
    efta-verify.mjs               # The verification tool (Node.js)
  results/
    verification-report.json      # Full results (every file, every status code)
    truly-deleted-67.json         # The 67 files genuinely purged from DOJ server
    accessible-394.json           # The 394 files still on DOJ server
    wayback-recovery-results.json # Wayback Machine URLs for all 67 deleted files
    wayback-check-results.json    # Wayback availability check results
    file-hashes.json              # SHA-256 hashes of all 461 recovered PDFs
    s3-forensic-report.md         # Detailed server header analysis
  docs/
    methodology.md                # How we found this, step by step
    age-gate-analysis.md          # Technical breakdown of the DOJ age verification
    timestamp-analysis.md         # The re-upload timeline and what it means
```

## A Note on Victim Privacy

Some of these documents contain victim names, addresses, phone numbers, and FBI interview details. The DOJ was required to redact this information before publication. In some cases, [they failed to do so](https://www.cnn.com/2026/02/26/politics/epstein-photos-redacted-nudes).

**This project publishes the verification tool, the methodology, and the metadata — not the documents themselves.** We do not distribute PDFs. Anyone can use the tool to verify our findings independently. Handling, screening, and responsibly publishing document contents is work for credentialed journalists and oversight bodies, not open-source researchers.

If you are a journalist or investigator working with these files, please exercise care with victim-identifying information.

## Sources & Acknowledgments

- **[Roger Sollenberger](https://sollenbergerrc.substack.com/)** — Broke the story that FBI interview records about a Trump accuser were removed from the DOJ site (Feb 15, 2026). NPR and CNN followed his reporting. His identification of specific EFTA document numbers informed the broader investigation.
- **[Tommy Carstensen](https://tommycarstensen.com/epstein/)** — His deletion tracker identified all 461 removed EFTA numbers. Without his work, this project would not exist.
- **[rhowardstone/Epstein-research](https://github.com/rhowardstone/Epstein-research)** — Forensic analysis library covering the full 218 GB corpus. Their EFTA dataset mapping table provided the URL pattern.
- **Community EFTA accountability research** — This recovery project contributes to broader community efforts to document and preserve the EFTA record.
- **[Internet Archive / Wayback Machine](https://web.archive.org)** — Cached all 67 truly-deleted files on January 31, 2026, one day after the EFTA release. Without the Archive, those files would be gone.
- **[chad-loder/efta-analysis](https://github.com/chad-loder/efta-analysis)** — Community EFTA analysis.
- **[yung-megafone/Epstein-Files](https://github.com/yung-megafone/Epstein-Files)** — Torrent archive of EFTA releases.

## Legal

This tool accesses publicly available US government documents hosted on public infrastructure with no access controls. It does not bypass authentication, circumvent security measures, or violate any terms of service. All documents were released under the Epstein Files Transparency Act (PL 118-299), a federal law mandating public disclosure.

The age verification cookie (`justiceGovAgeVerified=true`) is a content advisory — equivalent to clicking "I am 18" on any age-gated website. It is not authentication. Setting it programmatically is functionally identical to a browser setting it after a click event.

The tool uses HTTP HEAD requests at a rate slower than a standard web crawler.

## License

MIT — the tool is open source. The documents themselves are US government works and are not subject to copyright.
