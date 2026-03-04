# Methodology

## How We Found — and Recovered — All 461 "Deleted" EFTA Files

### Background

On February 15, 2026, journalist [Roger Sollenberger](https://sollenbergerrc.substack.com/) reported that FBI interview records about a Trump/Epstein accuser had been removed from the DOJ's EFTA release. On February 24, [NPR](https://www.npr.org/2026/02/24/nx-s1-5723968/epstein-files-trump-accusation-maxwell) and [CNN](https://edition.cnn.com/2026/02/24/us/epstein-files-trump-accuser-missing-files-invs) amplified the story, confirming 53+ missing pages and 90+ absent FBI interview records.

Separately, [Tommy Carstensen's deletion tracker](https://tommycarstensen.com/epstein/deleted.html) had been documenting removed files, identifying 461 EFTA documents that returned HTTP 404 from the DOJ website.

We wanted to know: were these files actually deleted, or just hidden?

### Step 1: Identify the URL Pattern

The DOJ serves EFTA files from Amazon S3 using a consistent URL pattern documented by [rhowardstone](https://github.com/rhowardstone/Epstein-research):

```
https://www.justice.gov/epstein/files/DataSet%20{N}/EFTA{########}.pdf
```

Each of 12 datasets covers a sequential range of EFTA numbers. The mapping is deterministic — given any EFTA number, you can construct the exact URL.

### Step 2: Discover the Age Gate

Initial requests returned HTTP 302 redirects to `/age-verify` for every URL. Inspecting the age verification page revealed:

- It's a Drupal behavior (`Drupal.behaviors.ageVerifyBlock`)
- Clicking "Yes" sets a cookie: `justiceGovAgeVerified=true; path=/; max-age=3600`
- Without the cookie, **all** URLs under `/epstein/files/` redirect to age-verify — even completely fabricated EFTA numbers
- The redirect is a blanket rule on the URL path, not an index lookup

This is a content advisory, not a security mechanism. No authentication is involved. Full technical analysis: [age-gate-analysis.md](age-gate-analysis.md).

### Step 3: Build the Verification Tool

We wrote `efta-verify.mjs` — a Node.js script that:

1. Contains all 461 deleted EFTA numbers from Carstensen's tracker
2. Maps each to its dataset and constructs the DOJ URL
3. Sends HTTP HEAD requests with the age verification cookie
4. Records the response status (200 = on S3, 404 = purged)
5. Rate-limits to 1.2 seconds between requests

### Step 4: Run the Full Scan

On March 1, 2026, we checked all 461 files:

- **394 returned HTTP 200** — served from Amazon S3 with PDF content-type headers, etags, and file sizes ranging from 48 KB to 245 MB
- **67 returned HTTP 404** — genuinely purged from S3 storage
- **0 errors** — clean scan

### Step 5: Discover the Re-Upload Pattern

Analyzing the `last-modified` headers on the 394 accessible files revealed they were **not left behind from the original release**. Every file was uploaded after the deletions were reported:

| Date | Time | Files Uploaded | Context |
|------|------|---------------|---------|
| Feb 19, 2026 | ~11 PM | 316 | Night after Sollenberger's Feb 18 report on DOJ removing records |
| Feb 24, 2026 | ~3 AM | 1 | Same day NPR/CNN published |
| Feb 27, 2026 | ~2 AM | 66 | Continued press scrutiny |
| Feb 27, 2026 | ~6 PM | 11 | Same day, second batch |

**Zero files have timestamps from the original January 30 EFTA release.** Someone with AWS credentials re-uploaded 394 files to S3 in batches — but never restored the public-facing links in the Drupal CMS.

The Feb 19 batch was mostly small files (156 under 60 KB). The Feb 27 batch skewed large (61 of 77 over 500 KB, 1.5 GB total). Small files first, heavy documents later.

Full analysis: [timestamp-analysis.md](timestamp-analysis.md).

### Step 6: Recover the 67 From Wayback Machine

All 67 files purged from S3 were found in the Internet Archive's Wayback Machine, cached on **January 31, 2026** — one day after the EFTA release, before the DOJ deleted them. Recovery rate: 67/67 (100%).

The Wayback availability API returned false negatives for 3 files; the CDX API confirmed all 3 were present. Any recovery workflow should use the CDX API as a fallback.

Download URLs follow this pattern:
```
http://web.archive.org/web/{timestamp}if_/https://www.justice.gov/epstein/files/DataSet%20{N}/{EFTA_ID}.pdf
```

### Step 7: Content Analysis (Text Only)

We extracted text from recovered files without rendering images. Key findings:

**The 394 re-uploaded files** contain primarily:
- Emails (Epstein's `jeevacation@gmail.com` correspondence, Lesley Groff communications)
- Financial records (Deutsche Bank wire confirmations, Chase bank statements, Butterfly Trust transactions)
- Media clips (Daily Mail articles about Prince Andrew)
- Single-page redacted scans
- Court filings (Southern District of New York)

**The 67 truly-deleted files** contain:
- FBI 302 witness interviews
- A witness declaration stating: *"I personally witnessed Defendant Trump telling the Plaintiff that she shou..."*
- Palm Beach Police Department Incident Report (the original)
- Internal DOJ/FBI emails about the NPA plea deal negotiation (2008)
- Victim notification logs with confidential contact information
- FBI case summary: *"Child Sex Trafficking investigation"*
- First Bank Virgin Islands financial records
- Deutsche Bank asset movement authorizations

**The most sensitive material received the hardest delete.**

### What This Means

The DOJ's handling of the 461 files involved three distinct actions:

1. **All 461** were removed from the Drupal CMS index (the browseable page at justice.gov/epstein)
2. **67** were specifically purged from S3 storage — these contain victim interviews, police reports, and plea deal communications
3. **394** were re-uploaded to S3 in batches correlated with press coverage — but the public-facing index was never updated

The re-upload pattern raises questions that we document but do not answer. The files could have been restored by someone acting with authorization, without authorization, or under duress. We present the timestamps and let readers evaluate.

### What the "53 Missing Pages" Actually Are

NPR's "53+ deleted pages" and our "67 deleted files" are **different findings**:

- The **53 pages** were identified by Sollenberger through Bates stamp gaps — sequential serial numbers that skip, indicating pages exist in the government's numbering system but were never uploaded to the DOJ website. These pages don't have EFTA file numbers.
- CNN's **90+ missing records** are FBI 302 interview memos listed in the Maxwell trial evidence log but absent from the DOJ site.
- Our **67 deleted files** are PDFs that WERE published and subsequently purged from S3.

These are three separate categories of missing material.

### Limitations

1. **We cannot confirm the re-uploaded files are identical to the originals.** S3 versioning is disabled (`x-amz-version-id: null`), so there is no version history. The files could have been modified before re-upload. Hash comparison against pre-deletion copies (e.g., from the [yung-megafone torrent archive](https://github.com/yung-megafone/Epstein-Files)) could verify integrity but has not been performed.
2. **We did not render images from any file.** Some files — particularly the 27 scan-only PDFs among the truly-deleted 67 — may contain photographs. We extracted text metadata only.
3. **Some files may contain improperly unredacted victim information.** CNN [reported](https://www.cnn.com/2026/02/26/politics/epstein-photos-redacted-nudes) that the DOJ published explicit images without proper redaction. We do not distribute file contents.
4. **The Drupal index was not directly inspected.** The main justice.gov/epstein page is behind Akamai bot protection (QueueIT interstitial). We confirmed files are not browseable by verifying Carstensen still lists them as deleted.

### Reproducibility

Anyone can reproduce these results:

```bash
git clone https://github.com/EFTA-Recovery/EFTA-Recovery.git
cd EFTA-Recovery
node tool/efta-verify.mjs --limit 10 --verbose
```

Requires Node.js 18+ and an internet connection. No API keys, no authentication, no special access.

The timestamp analysis can be reproduced by examining the `last-modified` headers in `results/accessible-394.json`.
