# API reference

Set `x-api-key` to the assessment API key on every request. Send JSON bodies on POST and PATCH with `Content-Type: application/json`. Protected responses use `Cache-Control: no-store`.

All four endpoints return the same lead shape. A successful create returns the body shown below, plus `Location: /api/leads/8ef93cda-6975-49aa-98b4-3e2c3d1fe842`. GET by ID and PATCH each return the same shape with status `200`. Notes may be empty. Optional fields that were omitted on create are returned as `null`.

### Create a lead

`POST /api/leads` returns `201 Created`.

```json
{
  "name": "Morgan Lee",
  "phone": "(416) 555-0123",
  "email": "morgan@example.com",
  "source": "website",
  "budget": 750000,
  "looking_for": "Three-bedroom home in Brampton",
  "notes": "Prefers a weekend viewing."
}
```

```json
{
  "success": true,
  "data": {
    "id": "8ef93cda-6975-49aa-98b4-3e2c3d1fe842",
    "name": "Morgan Lee",
    "phone": "+14165550123",
    "email": "morgan@example.com",
    "source": "website",
    "budget": 750000,
    "looking_for": "Three-bedroom home in Brampton",
    "status": "new",
    "notes": [
      {
        "id": "f8611357-9252-4017-afe2-a9ec7275deb9",
        "text": "Prefers a weekend viewing.",
        "created_at": "2026-12-01T12:00:00.000Z"
      }
    ],
    "created_at": "2026-12-01T12:00:00.000Z",
    "updated_at": "2026-12-01T12:00:00.000Z"
  }
}
```

| Field         | On create                                                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | Required, trimmed, 1–120 characters                                                                                               |
| `phone`       | Required, up to 50 characters of input. Must be a valid Canadian number that can be normalized to E.164. Extensions are rejected. |
| `email`       | Optional valid email, up to 254 characters                                                                                        |
| `source`      | Required. One of `website`, `instagram`, `facebook`, `phone`, `referral`                                                          |
| `budget`      | Optional JSON number in CAD from 0 to 999999999999.99, with at most two decimal places                                            |
| `looking_for` | Optional trimmed text of 1–1,000 characters                                                                                       |
| `notes`       | Optional initial note as a trimmed string of 1–2,000 characters                                                                   |

Omit optional fields without a value. The input schemas reject explicit `null`, unknown keys, numeric strings for budget, and server-owned fields such as `id` and `status`. A repeat submission with the same normalized phone returns `409 DUPLICATE_LEAD`.

### List leads

`GET /api/leads?status=new&source=website&page=1&limit=10` returns `200 OK`. The optional filters combine using AND. The first page is 1 and the default limit is 20. The maximum limit is 100 and the maximum page is 9007199254740991. Page and limit must be positive integers. Unknown or repeated query parameters are rejected.

Each item in `data` has the full lead shape shown above. Here is a complete response for a page beyond the last matching record when that one record exists.

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 2,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": true
  }
}
```

The matching count includes all pages. A filter with zero matches has `totalPages: 0` and both navigation flags are false. `hasPreviousPage` indicates earlier results exist when the requested page exceeds 1, including pages beyond the end. Results sort by `created_at DESC, id DESC`.

### Get one lead

`GET /api/leads/8ef93cda-6975-49aa-98b4-3e2c3d1fe842` returns `200 OK` with the lead in `data`. An invalid UUID returns `400`. A valid UUID with no lead returns `404`.

### Update a lead

`PATCH /api/leads/8ef93cda-6975-49aa-98b4-3e2c3d1fe842` returns `200 OK` with the updated lead in `data`.

```json
{
  "status": "contacted",
  "note": "Left a voicemail."
}
```

Provide `status`, a trimmed `note` of 1–2,000 characters, or both. The response adds the note to the end of `data.notes` with a generated ID and timestamp. Repeating the current status alone preserves `updated_at`. Notes can be added in any status and each accepted request containing a note appends one entry. Updates with a rejected transition leave the lead unchanged.

| From                        | Allowed different statuses  |
| --------------------------- | --------------------------- |
| `new`                       | `contacted`, `closed_lost`  |
| `contacted`                 | `qualified`, `closed_lost`  |
| `qualified`                 | `closed_won`, `closed_lost` |
| `closed_won`, `closed_lost` | None                        |

### Errors

```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_LEAD",
    "message": "A lead with this phone number already exists."
  }
}
```

| Status | Code or condition                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------ |
| 400    | `VALIDATION_ERROR` for invalid fields, query parameters or UUIDs, or `INVALID_JSON` for malformed JSON |
| 401    | `UNAUTHORIZED` for a missing or incorrect API key                                                      |
| 404    | `LEAD_NOT_FOUND` when a valid lead ID has no match                                                     |
| 405    | `METHOD_NOT_ALLOWED` for an unsupported HTTP method after authentication                               |
| 409    | `DUPLICATE_LEAD` or `INVALID_STATUS_TRANSITION`                                                        |
| 413    | `PAYLOAD_TOO_LARGE` for a body over 16 KiB                                                             |
| 500    | `DATABASE_ERROR` or `INTERNAL_SERVER_ERROR`                                                            |
| 503    | `DATABASE_ERROR` when Supabase reports temporary unavailability                                        |

Validation errors may include field-level `details`. Internal errors use generic messages. Client examples and negative cases are available in the [Postman collection](../postman/leads-api.postman_collection.json).
