# Video walkthrough

Aim for about eight minutes. Keep the camera on for the entire recording and describe the project in your own words. Use fictional lead data and frame the recording around the requests and responses that demonstrate the project. [Production API](https://real-estate-leads-api-beige.vercel.app/api/leads)

## Prepare Postman before recording

1. Import the [collection](../postman/leads-api.postman_collection.json) and [production environment](../postman/vercel-production.postman_environment.json). Select **Real Estate Leads API - Production** in the environment selector.
2. Mark `api_key` secure and set its local value to the Leads API key. Leave the shared value blank. Close the variable editor, request headers, authorization tabs, and Postman Console before starting the screen recording. [Postman environment variables](https://learning.postman.com/docs/use/send-requests/variables/environment-variables)
3. Choose a fresh fictional `+141655501xx` number as the collection's `fixture_phone`. Rehearse with a separate fresh fixture. For each successful create, keep its returned ID and normalized phone privately for cleanup.

## Recording outline

| Time      | What to cover                                                                                                                                                                                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:45 | Introduce yourself and give one line about your background.                                                                                                                                                                                                                                                     |
| 0:45–1:30 | Explain how scattered spreadsheets and inboxes cause lost leads and duplicate follow-ups for a GTA real estate team.                                                                                                                                                                                            |
| 1:30–3:30 | Demonstrate the request sequence below, including all four endpoints and at least two intentional failures.                                                                                                                                                                                                     |
| 3:30–5:00 | Trace one request from the Next.js route through API-key validation, Zod, the service and the Supabase repository. Show the migration’s table, unique constraint, indexes, and protected permissions.                                                                                                           |
| 5:00–6:30 | Walk through the allowed status changes and explain how the row lock protects the transition and note append. Explain the phone identity trade-off and why offset paging fits this dataset.                                                                                                                     |
| 6:30–7:30 | Show the 119 passing automated tests and 23 passing production HTTP assertions. Explain what the mocked repository suite verifies and what the hosted concurrency tests verify. Describe an issue you reviewed and fixed in the AI-assisted implementation using the development log and your own verification. |
| 7:30–8:30 | Discuss the improvements you would prioritize, such as per-agent authorization, distributed rate limiting, a dedicated notes table or cursor pagination.                                                                                                                                                        |

## Demonstrate and clean up the fixture

1. Run **Create lead** (`POST /api/leads`). Show the `201`, normalized phone, and `Location` header. The collection captures `lead_id` from this response.
2. Run **Combine filters** (`GET /api/leads`) with `status=new`, `source=website`, and `limit=1`. Show the new fixture and pagination metadata. Confirm the result shows the fictional fixture before including the response in the recording.
3. Run **Get one lead** (`GET /api/leads/:id`) to fetch the captured ID. Run **Advance status to contacted** followed by **Advance status and append note** (`PATCH /api/leads/:id`). Show the updated status and the appended note.
4. Show at least two failures. **Reject missing API key** returns `401`, **Reject an invalid phone** returns `400`, and **Reject a duplicate phone** returns `409` for the same number in another format.
5. After recording, use the exact returned UUID and normalized phone to remove each successful demo or rehearsal fixture. Keep SQL Editor and credentials off camera. [Exact fixture cleanup](DEPLOYMENT.md#4-verify-the-live-api)

After uploading, open the final video link while signed out and confirm it plays without requesting access.
