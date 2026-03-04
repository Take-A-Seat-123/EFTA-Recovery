# DOJ Age Gate — Technical Analysis

## Summary

The DOJ's EFTA file server uses a cookie-based age verification gate. It is a content advisory, not a security mechanism. No authentication is involved.

## Mechanism

### Request Flow (without cookie)

```
GET /epstein/files/DataSet%209/EFTA00039421.pdf
→ HTTP 302 Redirect
→ Location: /age-verify?destination=/epstein/files/DataSet%209/EFTA00039421.pdf
```

### Age Verification Page

The page at `/age-verify` contains a simple binary choice:

```html
<div id="age-verify-block">
  <h2>Are you 18 years of age or older?</h2>
  <div class="age-gate-buttons">
    <button id="age-button-yes" class="doj-btn__ghost">Yes</button>
    <button id="age-button-no" class="doj-btn__regular">No</button>
  </div>
</div>
```

### JavaScript Handler

Located in the Drupal theme JS bundle. Uses the [js-cookie](https://github.com/js-cookie/js-cookie) library (loaded from CDN):

```javascript
Drupal.behaviors.ageVerifyBlock = {
  attach: function(context, settings) {
    // Cookie configuration
    const cookieName = 'justiceGovAgeVerified';
    const cookieCreate = cookieName + '=true; path=/; max-age=3600';

    // On "Yes" click:
    // 1. Sets cookie: justiceGovAgeVerified=true (1 hour expiry)
    // 2. Redirects to: destination parameter from URL
    function verifyAge(verified) {
      if (verified) {
        document.cookie = cookieCreate;
        window.location.replace(destination);  // destination from URL param
      }
    }
  }
};
```

### Request Flow (with cookie)

```
GET /epstein/files/DataSet%209/EFTA00039421.pdf
Cookie: justiceGovAgeVerified=true
→ HTTP 200
→ Content-Type: application/pdf
→ Server: AmazonS3
→ [PDF content]
```

## Infrastructure

| Layer | Technology | Role |
|-------|-----------|------|
| Frontend | Drupal 10 (nginx) | CMS, age gate, file index |
| CDN | Akamai | Bot protection (main page only), caching |
| Storage | Amazon S3 | Actual PDF file storage |
| Bot Protection | Akamai QueueIT | Interstitial challenge on main /epstein page |

### Key Observation

The Akamai bot protection (QueueIT interstitial challenge) is applied to the main `/epstein` page but **not** to direct file URLs under `/epstein/files/`. This means:

- Browsing `justice.gov/epstein` triggers bot detection
- Directly accessing `justice.gov/epstein/files/DataSet%209/EFTA00039421.pdf` with the age cookie bypasses all bot protection

## Security Assessment

This is not a security vulnerability. The age gate is a content advisory for sensitive material (similar to age gates on tobacco or alcohol websites). It does not constitute:

- Authentication (no username/password)
- Authorization (no role-based access)
- Access control (no IP restrictions, no API keys)
- Encryption of access (public HTTPS, standard TLS)

The cookie `justiceGovAgeVerified=true` is functionally equivalent to clicking "I am 18" on any content advisory page. Setting it programmatically is no different than a browser setting it after a click event.
