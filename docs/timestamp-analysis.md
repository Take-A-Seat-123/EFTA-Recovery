# Timestamp Analysis

## The Re-Upload Pattern

### Summary

The 394 EFTA files accessible on DOJ's S3 infrastructure were **not left behind from the original January 30, 2026 release**. Every file has a `last-modified` timestamp from February 19, 24, or 27, 2026 — after the deletions were publicly reported.

Someone with AWS credentials re-uploaded these files to S3 in three batches, correlated with press coverage of the missing documents. The public-facing Drupal CMS index was never updated — the files are on the shelf but not in the catalog.

### Timeline

```
Jan 30          EFTA files originally published on DOJ website
                Files removed from Drupal index at unknown date(s)
                Carstensen's tracker documents 461 HTTP 404 responses

Feb 15          Sollenberger reports FBI interviewed Trump accuser,
                records largely absent from EFTA release

Feb 18          Sollenberger reports DOJ REMOVED records of multiple
                FBI interviews with underage Trump accuser

Feb 19 11PM     ██████████████████████████████████ 316 files re-uploaded to S3
                (DS9: 47, DS10: 133, DS11: 135, DS12: 1)

Feb 24 3AM      █ 1 file re-uploaded to S3
                (DS3: 1)
                Same day: NPR and CNN publish stories on 53+ missing
                pages and 90+ absent FBI interview records

Feb 27 2AM      █████████████ 66 files re-uploaded to S3
                (DS9: 55, DS10: 7, DS11: 3, DS12: 1)

Feb 27 6PM      ██ 11 files re-uploaded to S3
                (DS9: 11)
```

### Upload Pattern Details

**Batch 1 — February 19, 11:00 PM (316 files)**

All timestamps fall within a 2-minute window (23:12:34 to 23:14:49 UTC), consistent with an automated `aws s3 sync` or batch upload operation.

- 156 files under 60 KB (single-page scans, likely redacted)
- 114 files 60 KB – 500 KB
- 6 files 500 KB – 5 MB
- 33 files 5 – 50 MB
- 7 files over 50 MB
- **Total: ~1.5 GB**

This batch skews small. The majority are single-page redacted scans.

**Batch 2 — February 24, 3:00 AM (1 file)**

A single file from Dataset 3 (EFTA00005386, 33.5 MB). Uploaded the same morning NPR and CNN published their reports.

**Batch 3 — February 27, 2:00 AM and 6:00 PM (77 files)**

Two sub-batches on the same day:
- 2:00 AM: 66 files (DS9: 55, DS10: 7, DS11: 3, DS12: 1)
- 6:00 PM: 11 files (all DS9)

This batch skews large:
- 4 files under 60 KB
- 12 files 60 KB – 500 KB
- 21 files 500 KB – 5 MB
- 30 files 5 – 50 MB
- 10 files over 50 MB
- **Total: ~1.5 GB**

Small files first (Feb 19), heavy documents later (Feb 27).

### What the Timestamps Tell Us

1. **These are not originals.** No file has a timestamp from the January 30 release. Every file was written to S3 after the public learned about the deletions.

2. **The uploads correlate with press coverage.** 316 files appeared the night after Sollenberger's Feb 18 article. 1 file appeared the morning NPR/CNN published. 77 more appeared three days later. The timing is consistent with someone responding to external pressure.

3. **The CMS was never updated.** Carstensen's tracker still lists these files as deleted. The DOJ's browseable page does not link to them. Someone restored the S3 objects but did not (or could not) update the Drupal index.

4. **We cannot determine intent.** The pattern is consistent with several scenarios:
   - A DOJ staffer or contractor restoring files without authorization (silent resistance)
   - The DOJ preparing to re-publish files but not completing the CMS update
   - Files being re-uploaded with modifications before a planned restoration
   - An automated backup process restoring files to S3 on a schedule

5. **S3 versioning is disabled.** There is no version history to compare against. If the re-uploaded files differ from the originals, we cannot detect it through S3 alone. Hash comparison against pre-deletion copies (e.g., from torrent archives) is the only verification method.

### How to Verify

The timestamps are in the `lastModified` field of `results/accessible-394.json`. You can also verify directly:

```bash
curl -sI -H "Cookie: justiceGovAgeVerified=true" \
  "https://www.justice.gov/epstein/files/DataSet%209/EFTA00039421.pdf" \
  | grep -i last-modified
```

Expected output (as of March 1, 2026):
```
last-modified: Fri, 27 Feb 2026 02:56:41 GMT
```

This file was originally published on January 30, 2026. Its current `last-modified` date is February 27 — 28 days later.
