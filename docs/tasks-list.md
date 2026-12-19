# Tasks list

### 1. Create project structure - setup (FE, BE)

**status: done**

- Nx Monorepo with backend (Nest.js), frontend (Angular 21) and shared datatypes library
- use previously prepared template repository https://github.com/monikadembek/fullstack-app-template-nx-nestjs-angular

---

### 2. Implement basic layout in frontend app (FE)

**status: done**

- top header
- footer
- main container
- home page

---

### 3. Supabase passwordless auth with OTP 6 digit (FE)

**status: done**

- login page - sends link to user with 6 digit code
- if user signs in for the first time then new user is created in Supabase and email with sign up confirmation link is sent
- verify page - form to submit 6 digit code (only in user sign in flow, not in user sign up flow)
- if success navigates to main page
- **sending emails with custom SMTP** - needs to be implemented bc Supabase has limit of sending only 2 email per hour, use Resend service (3000 email/month, 100 emails/day in free tier)

---

### 4. Sending emails with custom SMTP (Supabase, Resend services)

**status: done**

- must be implemented bc Supabase has limit of sending only 2 email per hour
  https://supabase.com/docs/guides/auth/auth-smtp
- add option to send custom SMTP email in Supabase, needs passing data from Resend
- create free Resend account - 3000 email/month, 100 emails/day in free tier, 1 domain
- add domain in Resend: auth.opticv.net
- add necessary dns records to the created subdomain
- Resend settings - integrate with Supabase
- https://resend.com/docs/send-with-supabase-smtp

---

### 5. Create database schema (BE)

**status: done**

- create database schema - prisma
- run initial migration

---

### 6. Handle user creation on the backend (BE)

**status: done**

Option 1 — Supabase Database Webhook (recommended)

Supabase can fire an HTTP POST to your NestJS backend whenever a row is inserted into auth.users. You configure this in the Supabase Dashboard under Database → Webhooks, pointing at e.g. POST /api/users/sync.

- Triggered automatically on first confirmed sign-in (when Supabase creates the auth user)
- No changes needed to frontend code
- Your NestJS endpoint receives the new user's id, email, etc. and does prisma.user.create(...)
- Also create the free Subscription row here atomically

Option 2 — "upsert on first authenticated request"

Add a NestJS guard or middleware that, after validating the Supabase JWT on any protected route, checks if a User row exists for that supabaseId and creates one if not.

- Lazy creation — user row appears on first real API call, not at sign-up
- Slightly more latency on the first request; also means User may not exist when you need it (e.g., a race with a webhook)
- Simpler to implement, no external webhook config needed

Option 3 — Explicit /api/users/me endpoint called by the frontend

After the OTP verify step succeeds, the frontend calls POST /api/users/me (or GET with upsert semantics). The backend creates the user if they don't exist, returns their profile.

- Frontend controls timing exactly
- Adds coupling — if the frontend skips this call (e.g., deep link after email confirm), no user row is created

---

My recommendation: Option 1 (webhook) + Option 2 as a safety net.

Use the Supabase webhook as the primary creation path, and add a lightweight upsert-if-missing check in your JWT guard as a fallback. This way you're never in a state where a valid Supabase session has no corresponding User row, regardless of how the user landed in the app.

---

### 7. Implement CV file upload (FE, BE, Cloudflare)

**Status: done**

- create account on Cloudflare R2 for storage
- upload user cv file - allow pdf or docx
- backend endpoint
- frontend new page upload-cv

---

### 8. Show list of user uploaded files in dashboard (BE, FE)

**status: done**

- new endpoint to retrieve licv of user cvs from CvDocument table
- new endpoint to delete cv
- new endpoint to download cv
- add dashboard page and display there a list of user uploaded cvs
- add buttons to download and delete cv

---

### 9. Implement parsing of uploaded user CV file (BE)

**status: done**

- parse pdfs and docx files
- store parsed content in table CvDocument in parsedText field

---

### 10. CV structured extraction (BE)

**status: done**

- extract cv data as structured output json from parsed text
- use some cheap model from Open AI for now, for example GPT-4.0-mini model
- prepare new endpoint which will be consumed by frontend as the first step in cv optimization creator after usr selects cv from the list

---

### 11. Prepare prompt templates for CV optimizations (BE)

**status: done**

- prepare prompt templates for 7 steps of CV optimization process
- seed database with prompt templates

---

### 12. Implement Job Application module on backend (BE)

**status: done**

- add CRUD endpoints related to job application

---

### 13. First step of CV optimization creator (FE)

**status: done**

- add new page /cv-optimization which will hold cv optimization creator
- add first step of creator where user can select cv and paste job application data
- run endpoint to save job application

---

### 14. Optimization process on backend - BullMq (BE)

**status - done**

- implement optimization process on backend
- add BullMq + Redis
- add docker compose
- add EventBus to inform controller when job is finished
- send SSE to FE

---

### 15. Trigger single job (BE)

**status: done**

- implement single job per promptType triggered manually in case a job fails, because currently all 7 jobs are triggered in one triggerOptimization() call
- add new POST endpoint for that

---

### 16. Usage tracking (BE)

**status: done**

- implement usage logging called inside every AI request
- implement cos t calculation, store costCents
- wire up Usage logging: UsageLog table exists in schema but no code writes to it currently, we need to populate it with proper data.

---

### 17. Refactor cv-optimization component (FE)

**status - done**

- rename cv-optimization-step1 component to job-upload component
- replace stepper primeng component with primeng accordion

---

### 18. Run cv data extraction in web app (FE)

**status: done**

- After user selects cv and submits job description call request to extract structured data from selected cv

---

### 19. Integrate Swagger (BE)

**status - done**

- add Swagger to backend app
- works only in dev environment
- accessible under http://localhost:3000/swagger

---

### 20. Trigger optimization process from web, wait for runId and listen to SSE (FE)

**status: done**

- run optimization process from frontend
- for now run job by job for consecutive propmt types instead of running full optimization at once
- handle SSE - server sent events

---

### 21. Display ATS Autopsy results (FE)

**status - done**

- add ats-score component
- display there results for RESUME_AUTOPSY
- display with modern nice UX

---

### 22. Display keyword gap analysis results (FE)

**status - done**

- add keyword-gap component
- display there results for KEYWORD_GAP
- display with modern nice UX

---

### 23. Display rewritten summary results (FE)

**status - done**

- add keyword-gap component
- display there results for SUMMARY_REWRITE
- display with modern nice UX

---

### 24. Display bullet upgrade results (FE)

**status - done**

- add bullet-rewriter component
- display there results for BULLET_UPGRADE
- display with modern nice UX

---

### 25. Display cover letter output (FE)

**status - done**

- add cover-letter-editor component
- display there results for COVER_LETTER
- display with modern nice UX

---

### 26. Display interview prep results (FE)

**status - done**

- add interview-prep component
- display there results for INTERVIEW_PREP
- display with modern nice UX

---

### 27. Add functionality to retry failed optimization for given prompt (FE)

**status: done**

- Add 'Retry' button to each accordion panel in case optimization fails or if computed signals like autopsyResult and rest of those same type of signals return null, which means we got no data or data has invalid format which won't be passed to respective components to display it in UI.
- Retry should trigger only single optimization for that given prompt type which failed
- Retry button should be enabled only when optimization failed or returned result with wrong/missing values and nothing is displayed

---

### 28. Add 2 new endpoints to save user edited output and to get cvstructured data (BE)

**status: in progress**

- get structuredData for cv with given id
  GET /cv/:id/structured-data
- patch optimization with given id, save data to field userEditedOutout
  PATCH /optimizations/:id/user-output

---

### 29. Export interview prep output to pdf or docx (FE)

**status: done**

- add buttons "Export to pdf" and "Export to docx"
- export interview prep output to pdf file
- export interview prep to docx file

---

### 30. Export selected cover letter to pdf or docx

**status: done**

- Fix issue with double salutation displayed in cover letter text editor, only add the salution at the beginning of fullLetter if it is not already included.
- export selected cover letter with the eventual user tweaks to pdf file
- export selected cover letter with the eventual user tweaks to docx file

---

### 31. Select and apply optimizations, export optimized cv to pdf and docx

**status: done - partially**

1. Summary rewriten - allow selecting summary and editing

- allow user to select one of presented summary versions,
- display it in textarea so that user can edit it
- add button 'Apply selected version" to save it in db optimization_results for given prompt type in column userEditedOutput.

2. Keyword gap - allow selecting, modifying, adding missing keywords and applying it to cv -> moved to separate task

3. Bullet upgrades - allow selecting, modifying and applying suggestion to cv -> moved to separate task

4. Export optimized cv to pdf and docx

---

### 32. Create CV templates

**status: done**

- prepare 3 cv templates, based on the provided images;
- allow user to select one of the 3 templates before triggering the export to file,
- by default template number 1 should be selected and used for the exported cv in pdf and docx,
- the exported cv should reflect the visual style of the selected template.

---

### 33. Rate limiting: Per-user and per-IP, on both API and AI calls. Critical from day one. (BE, FE)

**status: done**

- implement per-user rate limiting (BE)
- implement per-IP rate limiting (BE)
- handle 429 too many requests error on frontend (FE)
- critical before deploy

---

### 34. Refactoring on backend - config service updates

**status: done**

The existing services use the flat uppercase key syntax (e.g. configService.get('SUPABASE_URL')), not the nested dot-path syntax (e.g. configService.get('supabase.url')). This is actually a deliberate NestJS ConfigModule behaviour — when you load env files, both styles work:

- configService.get('SUPABASE_URL') → reads directly from the env file ✅
- configService.get('supabase.url') → reads from the configuration() factory object ✅

The configuration.ts update is still correct and valuable because:

1. It documents all env vars in one typed place
2. It enables dot-path access (configService.get('openai.apiKey')) for future refactoring
3. It keeps the file in sync with validation.ts — no silent gaps

Why this matters: configuration.ts is the typed factory that maps raw env vars into the structured object injected via NestJS ConfigService. If a property isn't here, you can't access it through configService.get('supabaseUrl') — you'd have to fall back to process.env.SUPABASE_URL directly, which bypasses the config abstraction entirely.

The pattern should be: validate in validation.ts → map in configuration.ts → consume via ConfigService. Right now only the throttler vars follow this pattern consistently.

- update configuration.ts to add all the missing properties, grouping related ones (supabase, r2, redis, bullmq)
- update the use of configService.get() to use the properties from configuration.ts instead of raw env variables, which are taken from .env files and that skips the validation

---

### 35. Implement proper CORS handling

**status: done**

- allow only frontend app origin

---

### 36. Add Helmet middleware library for better security

**status: done**

- use helmet to improve security

---

### 37. Deploy to staging environment - Render

**status: done**

- Create .env file for staging environment.
- Create account on Upstash to use Redis, bc Redis from Docker can be used only in local environment.
- Deploy frontend and backend apps to Render free account which will be used as staging environment.
  frontend url: https://opticv-app-web.onrender.com/
  backend url: https://opticv-app.onrender.com/

---

### 38. Delete user account (BE & FE)

**status: done**

Backend:

- add endpoint to delete user account, when user deletes his account it should also delete all related data to this user and also delete files from R2

Frontend:

- add user settings section in dashboard where we display user data: email, current subscription tier, button to delete account,
- where user clicks delete accout we should get confirmation dialog,
- if user confirms account deletetion then when the account is deleted on backend we should log out current user.

---

### 39. Stored Optimizations - display list, dispplay selected optimization, delete single optimization

**status: done**
**time: 09.06.2026 - 10.06.2026**

- in dashboard display list of previous optimizations, divide uploaded cvs and executed optimizationas into 2 separate tabs
- add button to delete optimization - cascade delete job application data and cv optimization data
- display selected previous optimization in new route cv-optimization/:id - displays optimization suggestions, read-only job application data with link to cv and buttons to export optimized cv

---

### 40. Bullet upgrades - allow editing bullets and apply it to optimized cv

**status: done**
**time: 10.06.2026 - 11.06.2026**

- allow inline editing the suggested rewrite (BulletAction 'rewrite') and applying the edited version to cv;

---

### 41. Bullet upgrades - add missing bullets suggestions and remove recommended_cut bullets

**status: done**
**time: 11.06.2026**

- allow selecting suggested missing bullets and applying it to optimized cv;
- allow inline editing the suggested missing bullets and applying the edited version to optimized cv;
- allow selecting the recommended_cut bullets and removing them from optimized cv
- persist changes to bullets state on backend

---

### 42. Create landing page

**status: done**

**time: 30.05.2026 - 06.06.2026**

- build landing page in Astro

---

### 43. Improve UI

**status: Done**
**time: 7.06-09.06**

- add logo
- adjust top menu nav to reflect the styles used on landing page
- make footer similar to the one on landing page
- divide cv-optimization page into 4 sections with headers

---

### 44. Login and Verify pages - improve UI/UX

**status: done**
**time: 11.06.2026**

- improve UI and UX on login and verify pages - add necessary descriptions,
- match visual design of landing page,
- in Supabase change time expration of OTP code to 900s (15min)

---

### 45. Homepage - content change

**status: done**

**time: 11.06.2026-12.06.2026**

- change texts on homepage, use some content from landing page;
- display hero section,
- cards in grid with app features
- display the 3 step process of how to use OptiCV app

---

### 46. Cv-optimization page redesign

**status: done**

**time : 13.06.2026 - 15.06.2026**

- create a mockup of cv-optimization page with new visal structure consisting of sidebar on the left and content on the right displayed in cards and export section displayed in footer fixed to the bottom of the page, use Claude Design,
- implement mockup created with Claude Design

---

### 47. Apply UI changes to sections that present results of cv-optimization process

**status: in progress**

**time: 15.06.2026 -**

- based on the mockup created with Claude Design apply changes to the UI of sections that present cv-optimization results:
  - ATS Analysis
  - Keyword Gap
  - Summary Rewrite
  - Bullet Upgrades
  - Cover Letter
  - Interview Prep

---

### 48. Add new templates

**status: done**
**time: 16.06.2026 - 17.06.2026**

- add new templates, mockups are provided in html file
- add select with a limited number of accent colors that user can choose from and the selected color will be applied as the accent color on the cv
- in export footer component next to the templates select add button that will open dialog with information:
  - All templates are ATS friendly
  - Information ATS friendly template should consist of

---

### 49. Template preview - show in cards with A4 format

**status: done**
**time: 17.06.2026 - 18.06.2026**

- template preview should show optimized cv in A4 format instead of adjusting to the dialog size
- for longer cvs multiple A4 cards should be displayed with content flowing from one page to the next
- vertical and horizontal scrollbars should be displayed if A4 card is bigger than the dialog size
- set the same page margins as the pdf and docx have

---

### 50. After the optimization process runs the job posting section is hidden, it should still be visible

**status: done**

**time: 18.06.2026 - 19.06.2026**

- make the job posting form section still visible after the optimization process runs
- for state 'processing' and 'completed' the job posting section should still be visible, but form should be in readonly mode
- in the top right corner of the page display button to run new optimization

---

### 51. Keyword Gap - allow editing missing keyword and applying them to optimized cv

**status: done**

**time: 19.06.2026 - 22.06.20226**

- add edit buttons to missing keywords so user can edit keyword, similar to what is implemented in bullet upgrades section
- allow keywords with suggestedPlacement 'experience_bullet' to be added to the optimized CV by letting user pick which experience position to append the recommendation text as a new bullet
- when editing the 'experience_bullet' the edit input should display quoted text from the recommendation property, if that text is missing than edit field should contain just the keyword

---

### 52. ATS score and keywords score - update them when user applies suggestions

**status: done**

**time: 22.06.2026 - 23.06.2026**

- do research on how this could be implemented, do we need another call to AI to check the scores in order to update them or can we update without llm calls?
- update predicted ATS score and keywords score when user applies suggestions to cv
- display updated results in sidebar and in sections

---

### 53. Summary rewrite - reset selected summary to original

**status: done**

**time: 23.06.2026**

- implement functionality to reset selected summary to original

---

### 54. Visual improvements in docx and pdf exported files structure

**status: done**
**time: 24.06.2026 - 28.06.2026**

- pdfs and docx files need some improvements regarding their visual structure, they must be adjusted to look similar to html template preview
- disable the selector with accent colors when classic and minimal templates are selected

---

### 55. Expand job description allowed characters number to 8000 (BE & FE)

**status: done**
**time: 28.06.2026**

- update job description max length to 8000 characters

---

### 56. Small visual improvements

**status: done**
**time: 29.06.2026**

- Display link to cv optimization page after user successfully uploads cv file
- Define width and maxwidth of confirmation dialogs
- Change text on confirmation dialog when user deletes uploaded cv, add info that it will also remove all associated optimizations
- On first page add images to the 3-step process of using the app

---

### 57. LinkedIn Rewrite - prepare new prompt (BE)

**status: done**
**time: 30.06.2026**

- prepare new version of prompt for the LINKEDIN_REWRITE that will allow generating linkedIn profile informations based on uploaded cv and provided job description/job position, and will not require user to provede their current linkedin profile informations
- run npx prisma db seed

---

### 58. LinkedIn Rewrite - display results, allow export to pdf and docx (FE)

**status: done**
**time: 30.06.2026 - 1.07.2026**

- run process of preparing linkedIn informations based on uploaded cv and provided job description
- display results in ui
- export linkedin profile data to pdf and docx
- add information about linkedin feature on the home page

---

### 59. Bug - Missing scores in sidebar

**status: done**
**time: 2.07.2026**

- When user runs optimization process, after it finishes in the sidebar should appear section with scores, but it is not displayed.
- When user opens saved optimization the section with scores is also not displayed.
  Check why this is happening and suggest a fix.

---

Root Cause

The sidebar's showScores condition requires atsScore() !== null (line 94 of optim-sidebar.ts). The template passes projectedAtsScore() as the atsScore input (line 28 of cv-optimization.html).

projectedAtsScore() returns null in two situations (from recompute-scores.ts):

1. No selections have been made yet (lines 83–90)
2. Even after selections, if the projected score equals the original score (line 127–128)

So scores never show in the sidebar because:

- After running optimization: No selections made yet → projectedAtsScore() is null → showScores is false
- When opening saved optimization: Same problem — no selections active on load → null

The sidebar should show the baseline ATS score always (once results are available), and only switch to the projected score when it exists.

The Fix

In cv-optimization.html, change what's passed to the sidebar from projectedAtsScore() to a fallback:

[atsScore]="projectedAtsScore() ?? atsScore()"
[keywordScore]="liveKeywordScore()"

This way:

- If no selections have been made, projectedAtsScore() is null and it falls back to the raw atsScore() from the autopsy result
- Once the user makes selections that change the score, the projected score takes over

The liveKeywordScore() already handles this correctly because recomputeKeywordGapResult() returns the original score when no keywords are selected (it returns a clone with no changes on line 14 of recompute-scores.ts), so liveKeywordScore() will be non-null as soon as keywordGapResult is available. No change needed there.

File to edit: apps/opticv-web/src/app/features/cv-optimization/cv-optimization.html, line 28

---

### 60. Add Sentry to monitor errors in app

**status: done**
**time: 02.07.2026 - 03.07.2026**

- add Sentry to frontend app - https://docs.sentry.io/platforms/javascript/guides/angular/manual-setup/
- add Sentry to backend app - https://docs.sentry.io/platforms/javascript/guides/nestjs/

---

### 61. LinkedIn Skills section - replace skills to add with list of recommended skills (BE and FE)

**status: done**
**time: 1.07.2026**

- add version 3 of prompt for LINKEDIN.REWRITE, changes include replacing skillsToAdd with list of recommended skills ranked by recruter-search relevance, returns skills that are already included in cv and new skills to add,
- display list of recommended skills containing skills from CV and suggested new skills, maximum of 50 skills allowed.

---

### 62. Posthog integration (FE)

**status: done**
**time: 3.07.2026**

- integrate Angular app with Posthog
- capture custom events:
  - cv uploaded
  - cv deleted
  - optimization deleted
  - cv optimization run
  - export cv pdf and docv
  - export cover letter pdf and docx
  - export interview prep pdf and docx
  - export linkedin materials pdf and docx
  - sign in and sign out buttons
  - account deleted

---

### 63. Bugfix - fix issue when uploading cv - duplicate email bug

**status: done**
**time: 5.07.2026**

Root cause: apps/opticv-be/src/app/users/users.service.ts:29-33 — upsertUser matched on where: { supabaseId }, but email is also @unique on the User model (schema.prisma:63). Since SupabaseGuard.canActivate calls upsertUser on every authenticated request, any time a request came in with an email that already had a user row but a supabaseId Prisma hadn't seen yet (e.g. a Supabase auth identity was re-created/re-verified for the same email, or two first-time requests raced), the upsert tried to create a duplicate row and hit the email unique constraint — crashing the guard and returning a 500 on POST /api/cv/upload (and any other authenticated route).

Fix applied: changed the upsert's where to key on email (the stable identity) and update supabaseId on match, so re-authentication under a changed Supabase ID updates the existing row instead of trying to insert a duplicate.

Note: this narrows the race but doesn't eliminate it for two truly concurrent first-ever requests for a brand-new email — Postgres could still throw the same unique violation if two transactions insert the same new email simultaneously. If uploads are frequently fired in parallel right after signup, consider wrapping the upsert in a catch for the P2002 (unique constraint) Prisma error code and falling back to a plain findUnique, or moving to ON CONFLICT DO UPDATE via raw SQL.

Also fixed the corresponding test expectation in users.service.spec.ts. Found 27 pre-existing test failures in the opticv-be suite unrelated to this change (missing test providers like R2Service/ConfigService) — same failures exist on unmodified dev, so I left those alone.

---

### 64. UX - user doesn't know that must upload cv first before running cv optimization

**status: done**
**time: 5.07.2026**

Problem:
User logs in the app, clicks the Optimize my CV button in the hero section, gets navigated to optimize-cv page, pastes job offer and then it turns out thatthere is no cv uploaded and user doesn't know what to do, didn't know that cv must be uploaded first before any optimization can run.

Solution:
On homepage when user is logged in check if has any cv's already uploaded, if not, display button to Upload CV, otherwise display button to Optimize my CV.
On the upload page after successful upload replace link to Optimize Cv page with button to make it more obvious for the user as to what his next step should be.

Todo:

1. Add cvs signal store
2. Add to cvs signal store methods regarding getting user cvs
3. On homepage get user user cvs via signal store method and depending if user has cvs or not display either 'Upload your first CV' button or 'Optimize CV' button.
4. On upload page after successful upload replace link to Optimize Cv page with button

---

### 65. Use cv signal store for operations related to cvs

**status: done**
**time: 5.07.2026 - 6.07.2026**

- in the dashboard page incorporate cv store - replace loading cvs with method from cv store and update store state when deleting cv file
- on cv optimizations tab display button to go to upload page if user doesn't have any cvs uploaded yet instead of 'Run your first optimization' button
- move loading user cvs and populating store to app component from home component
- refresh cv store after user succesfully uploads a cv file
- on cv-optimization page use cvs from store instead of making request to api to get users cvs

---

### 66. Remove Sentry's 'Report a bug button'

**status: done**
**time: 06.07.2026**

- remove / hide 'Report a bug' button that is placed in bottom right corner of every page and was added when Sentry was integrated

---

### 67. UX - homepage changes

**status: done**
**time: 06.07.2026**

- remove photo with woman below the hero section
- put section with 3 step process below the hero section

---

### 68. UX - user uploads cv in language different than english, but OptiCV currently supports english cvs

**status: done**
**time: 06.07.2026**

- add warning or information on the upload page that OptiCV currently supports only English language cvs
- display it on the upload page and on homepage - step 1 upload

---

### 69. UX - Cv optimization page - allow collapsing/expanding section cards

**status: done**
**time: 7.07.2026**

- sections with optimizations are usually very long, add functionality to collapse/expand sections - add button in the header of each section to collapse/expand that section
- add a page-level "collapse all" / "expand all" button to expand/callapse all sections, place it in the top right corner, next to '+ New optimization' button,

---

### 70. UX - on the home page when user is not logged in hide button to upload cv

**status: done**
**time: 7.07.2026**

- homepage hero section displays button to sign in and button to upload cv or optimize cv even though user is not logged in - hide upload/optimize button for not signed in users

---

### 71. UX - add information about checking spam folder for email with 6-digit code

**status: done**
**time: 7.07.2026**

- sometimes emails from auth.opticv.net land in spam folder, add information for the user to check spam folder for email with login code - verify page
- add info that in case of first time login user will receive link instead of code - login page

---

### 72. Set up social media accounts - Facebook and Instagram

**status: done**
**time: 7.07.2026 - 08.07.2026**

- create account on Facebook for OptiCV - business account
- create account on Instagram for OptiCV - business account
- add icons with links to social media in the footer

---

### 73. Bug - exported cv doesn't contain polish letters

**status: done**
**time: 08.07.2026**

- extracted cv doesn't output polish letters in pdf files - helvetica font used in pdf doesn't support polish letters

Root cause: all four PDF export services (cv-export.service.ts, cover-letter-export.service.ts, interview-prep-export.service.ts, linkedin-export.service.ts) used jsPDF's built-in 'helvetica' font, which is a PDF Standard-14 font restricted to WinAnsi/Latin-1 encoding — it has no glyphs for Polish characters (ą, ć, ę, ł, ń, ó, ś, ź, ż and uppercase forms).

Fix:

- Added apps/opticv-web/src/app/features/cv-optimization/services/fonts/roboto-font-base64.ts — static Roboto TTF weights (Regular/Bold/Italic/BoldItalic), base64-encoded, which cover Latin Extended-A (Polish diacritics).
- Added fonts/register-pdf-font.ts — a registerPdfFont(doc) helper that embeds the font into a jsPDF document via addFileToVFS/addFont, and exports the PDF_FONT constant.
- Updated all four export services to call registerPdfFont(doc) right after creating the jsPDF instance, and replaced every 'helvetica' reference with PDF_FONT. The DOCX profiles/exports were left untouched — Word resolves fonts against installed system fonts and already handles Unicode correctly.
- Verified via a standalone Node script that the generated PDF embeds the TrueType font (FontFile2) with a ToUnicode CMap and correctly encodes Polish text.
- Fixed the three .spec.ts jsPDF mocks (cv-export, cover-letter-export, linkedin-export) to include addFileToVFS/addFont so tests don't break on the new call. Full test suite now passes except one pre-existing, unrelated failure in supabase.spec.ts.

---

### 74. Bug - invalid pdf text parsing

**status: done**
**time: 08.07.2026 - 09.07.2026**

- issue with extracting proper data from cvs that may contain columns, tables or more graphic elements

To test:

- test different models for the cv extraction, for the tests used cv with 2 columns and graphical items:
  - gpt-4o-mini - failed
  - gpt-5-mini - failed
  - gpt-5.4-mini - failed
  - gpt-5.2 - failed
  - claude-sonnet-4.5 - ok
  - gemini-3.5-flash-high - ok
- run tests on various CVs

Real reason for bug:
-issue is with pdf-parse library, it parses pdf with 2 columns in invalid way and then the model cannot properly extract data and return it in the given data structure

To do:

- consider omitting the pdf-parse library if it doesn't product proper results and instead run prompt with the pdf file attached to extract text content and put it in the defined data structure and then save the structured data in db

---

### 75. Bug - selected summary variant is not saved

**status: done**
**time: 09.07.2026**

- Selected summary variant is not persisted

---

### 76. Bug - selected keywords are not saved and reloaded correctly

**status: done**
**time: 09.07.2026**

- Selected keywords are not saved and then reloaded correctly when user opens stored optimizations

The bug had two parts, both in apps/opticv-web/.../cv-optimization.ts:

1. Toggling a keyword never triggered a save. When you click a keyword to select/deselect it, onKeywordToggled() only updated the in-memory selections signal — it never called the method that sends data to the backend. Every other similar action (editing a keyword, saving a bullet, etc.) called persistBulletState() after updating state; this one didn't.
2. Even if it had saved, the field didn't exist in the saved data shape. The app persists optimization edits as a JSON blob matching a type called BulletUserState. That type had fields for bullet edits, keyword edits, keyword-bullet positions, etc. — but no field for "which keywords are selected." So the data had nowhere to go, and there was nothing to read back when reloading.

The fix — 4 small changes:

1. packages/shared/datatypes/src/lib/datatypes.ts — added selectedKeywords?: string[] to BulletUserState, so the persisted shape can actually hold this data.
2. cv-optimization.ts — onKeywordToggled() — added a call to this.persistBulletState() after toggling, so a save is now triggered (matching the pattern used by sibling handlers).
3. cv-optimization.ts — persistBulletState() — added selectedKeywords: this.selections().selectedKeywords to the object that gets JSON-stringified and sent to the backend, so the current selection is actually included in the save payload.
4. cv-optimization.ts — loadStoredOptimization() — when reloading a stored optimization, added selectedKeywords: state.selectedKeywords ?? [] to the restore logic, so previously saved selections populate the UI again.

No backend or database changes were needed — the backend just stores this as an opaque JSON string (userEditedOutput), so once the frontend both writes and reads the new field, everything works end-to-end.

I also added 4 unit tests in cv-optimization.spec.ts covering: saving on toggle-on, saving on toggle-off, restoring keywords from stored state, and defaulting to [] when the field is missing (for backward compatibility with older saved data). Full suite passes except for 5 pre-existing, unrelated failures in home.spec.ts/footer.spec.ts.

---

### 77. Bug - selected cover letter and the eventual edited version is not saved

**status: done**
**time: 09.07.2026 - 10.07.2026**

- perist selected cover letter and edited content in database
- reload saved cover letter and edited content when user opens stored cv optimization

---

### 78. Add 'Optimize CV' button in the dashboard to each listed CV

**status: done**
**time: 10.07.2026**

- In the dashboard in the tab with uploaded cvs, add 'Optimize CV' button to each CV item, place it before the download icon button,
- When user clicks the button it should navigate to cv-optimization page and the given cv should be selected in the select input,
- remove 'Parsed' text as we no longer parse the pdf files.

---

### 79. UX/UI - Bullet upgrades visual improvements

**status: done**
**time: 10.07.2026 - 11.07.2026**

- suggested version and original versions are not very visible, maybe create sth like a diff or make the rewritten bullet more stand out
- display original version next to the rewritten version of bullet point
- collapse information for weakness and reason for rewrite,

---

### 80. UX/UI - Bullet upgrades - missing bullet points visual improvements

**status: done**
**time: 11.07.2026**

- ui changes: selected mising bullet card should have light green background
- display edit button always not only when missing bullet isselected

---

### 81. UX/UI - Dashboard redesing

**status: done**
**time: 12.07.2026**

- implement new designs for the dashboard
- add stats above tabs
- get data in dashboard component and pass to list of cvs and list of optimizations
- redesign list of cvs - display in table
- redesign list of optimizations - display in table
- add search functionality

---

### 82. Bug - Settings page displays data from previously logged in user, the same with list of cvs displayed in dashboard

**status: done**
**time: 12.07.2026 - 13.07.2026**

- user logs out, user logs in with different account, setting page displays data from previous user account and only after page refresh settings page shows correct data
- cv list is also displayed from previous account

To do:

- clean cv store when user signs out
- settings page shows old data because httpResource cached data - reload data when user enters settings page

---

### 83. Implement limits for different subscription tiers

**status: done**
**time: 13.07.2026**

We need to implement some limits for different types of subscription tiers that the app will give its users.
The app will offer 3 tiers: free, basic and pro so we need to change SubscriptionTier enum to hold values: FREE, BASIC, PRO.

FREE tier allows monthly:

- 1 CV otpimization run
- 1 cover letter generation
- 1 interview prep generation
- 2 templates for CV to choose from: default and classic

BASIC tier allows monthly:

- 10 CV otpimizations runs
- 10 cover letter generations
- 10 interview prep generation
- 10 linkedin profile content generations
- all CV templates available

PRO tier allows monthly:

- 30 CV otpimizations runs
- 30 cover letter generations
- 30 interview prep generation
- 30 linkedin profile content generations
- all CV templates available

Introduce limits for the number of files with CVs that a user can upload?
FREE: 2, BASIC: 10, PRO: 20

---

### 84. Redesign Account Settings page

**status: done**

**time: 14.07.2026**

- implement new design for account settings page

---

### 85. Implement adding user full name (BE & FE)

**status: done**

**time: 14.07.2026**

- implement the functionality to add user full name in account settings page
- add new api endpoint to store user full name in users table in the displayName column,
- validate the coming display name, allow max length of 100 characters
- on frontend modify current tempplate driven form to signal form

---

### 86. Implement user email change

**status: done**

**time: 14.07.2026 - 15.07.2026**

- implement user email change via updating the user data in supabase authentication
- process of changing email should be executed when user provides new email addres in settings page, clicks Change email button and then confirms the message in dialog window, which sends confirmation email to new email address with link which must be clicked to confirm the change in supabase
- use the plan from @docs/user-email-change.md

---

### 87. Save user notifications preferences (BE & FE)

**status: done**

**time: 15.07.2026**

- in account setting page user can turn on notification for product updates and job tips
- add new table Notifications with those options and add relation to user table
- prepare endpoint where user can send notification type with value true/ false and it would update that data in database
- on frontend in Account Settings page implement passing notifications values to backend via prepared endpoint, which should be executed when user clicks the switch toggle button

---

### 88. Upload CV page - redesing (FE)

**status: done**

**time: 15.07.2026 - 16.07.2026**

- change UI in the upload CV page

---

### 89. Top menu should show which page is opened

**status: done**

**time: 17.07.2026**

- the item in the top menu should indicate currently opened page
- display it bolded and green

---

### 90. Bug - the NaN in ATS score ring

**status: done**

**time: 17.07.2026**

- Fix the NaN ATS score bug - missing/non-finite issue.estimatedImpact treat as 0 instead of letting undefined \* n propagate as NaN
- investigate - the stored RESUME_AUTOPSY record you pasted has no estimatedImpact on any issue even though the type requires it — that's likely from before the field existed, or the AI prompt/schema isn't enforcing it.
  estimatedImpact was not required - must be reuired field

---

### 91. UX - Adding Help information to section in CV Optimization page

**status: done**

**time: 17.07.2026**

- add short, per-section explanations to the cv-optimization page, so users understand what each section is, why it matters, and how ATS uses it
- job-info-banner component should look like the rest of sections, now it is missing the header part

---

### Bug 92 - after user logs out or deletes account all items in menu stay visible

**status: done**

**time: 18.07.2026**

- when user logs out all items in the menu that are meant for the logged in users should be hidden,
- When user deletes its account, gets logged out, but account is already deleted so supabase logout returns error, we are redirected to login page but all item in top menu are visible, even the ones which should be visible only to logged in users.

---

### 93. Bug - Keywords gap section - position for added experience bullet type items is not preserved

**status: done**

**time: 18.07.2026 - 19.07.2026**

If we open cv-optimization page in stored mode, in the Keywords gap section if we selected previously keyword with suggested placement experience bullet the the selected position is not preserved and it should be. This must be fixed.

---

### 94. UX - In-app user guide - welcome guide + help icon

**status: done**
**time: 19.07.2026**

Help user understand and use the app by implementing in-app user guide.
Implement:

- A welcome modal shown once on first login, explaining the 3-step process.
- A persistent help icon in the header that reopens the welcome modal / guide on demand.
- after adding help icon to top menu, change Sign out button to icon button on mobile view so that everything fits on the screen

---

### 95. UX/UI - Redesign welcome modal

**status: done**
**time: 20.07.2026**

- implement new designs for the welcome modal, version 1c Intro -> tour -> finish Full first login journey, the html code is stored in the ui folder of that task together with the necessary images in uploads folder,
- when user clicks the help icon button in top menu show only the carousell steps 1-7, don't show the welcome screen and the finish screen, they should only be displayed for the first time login

---

### 96. UX/UI - CV optimization page - collapse all sections by default, expand first

**status: done**

**time: 22.07.2026 - 23.07.2026**

There is a lot of informations displayed on cv-optimization page, it might be overwhelming for the user.

The CV optimization results page (cv-optimization.html/.ts) renders 7-9 result sections (ATS Analysis, Keyword Gap, Summary Rewrite, Bullet Upgrades, Cover Letter, Interview Prep, LinkedIn Profile, plus Job Posting) stacked vertically. Once an optimization run completes, the page is reportedly 15-20 screens of scrolling, a real risk that users won't read through it or won't discover value further down (e.g. Cover Letter, Interview Prep, LinkedIn Profile near the bottom). Everything is rendered flat and expanded at once, with no hierarchy of "what matters most" vs "supporting detail."

- The first fix should be to collapse all sections by default and expand only the first section with ATS analysis results

---

### 97. UX/UI - CV optimization page - split results into 2 groups displayed in separate tabs

**status: done**

**time: 23.07.2026 - 24.07.2026**

Split result sections into two groups by content type, shown as separate tabs (or eventually separate routes), instead of one long page mixing both:

Group A — "CV Analysis": ATS Analysis, Keyword Gap, Summary Rewrite, Bullet Upgrades. These relate directly to editing/improving the resume itself.
Group B — "Additional Materials": Cover Letter, Interview Prep, LinkedIn Profile. Supplementary job-application materials, not resume edits.

---

### 98. Bug - Race condition error in usageQuota

**status: done**

**time: 23.07.2026**

**Prisma quota race condition**

Here's what's happening:

The bug: a classic upsert race condition.

checkAndConsume does this inside a transaction:

const row = await tx.usageQuota.upsert({
where: { userId_feature_periodStart: { userId, feature, periodStart } },
create: { userId, feature, periodStart, count: 0 },
update: {},
});

upsert is not atomic at the database level the way you'd hope — Prisma implements it as roughly "try to find/insert, and if a unique constraint violation happens during the insert, retry as an update." When two requests for the same (userId, feature, periodStart) arrive close together (e.g. a double-click, a retry, or two tabs), both transactions can simultaneously determine "no row exists yet" and both attempt to INSERT. Postgres's unique constraint on (userId, feature, periodStart) correctly allows only one insert to succeed — the second raises exactly this error: PrismaClientKnownRequestError ... Unique constraint failed on the fields: (userId, feature, periodStart). Prisma surfaces this as an unhandled exception rather than silently retrying the upsert as an update.

In this specific stack trace, it happened on the first call of the month for that user+feature (RESUME_AUTOPSY → some feature), since that's the only time the row doesn't already exist and the create branch of the upsert is exercised. Once the row exists, subsequent calls hit the update: {} branch of the upsert without issue — only concurrent first calls collide.

Why it's "unhandled" (handled: no): nothing in checkAndConsume or its caller (OptimizationService.triggerSingleJob) catches PrismaClientKnownRequestError with code P2002 (unique constraint violation), so it bubbles up to the global exception filter and gets reported as a 500 to the client — the user's RESUME_AUTOPSY run failed even though quota logic itself is conceptually fine.

Likely trigger: the user probably double-submitted the run (double click, or a retry from the frontend/network layer) so two run/RESUME_AUTOPSY requests landed at nearly the same time for the same job application/user.

No code changes made, per your request — let me know if you'd like me to suggest/implement a fix (e.g., catching P2002 and retrying, or restructuring as createMany ... skipDuplicates followed by the updateMany).

**Fix summary**

apps/opticv-be/src/app/quota/quota.service.ts — checkAndConsume now catches the race where two concurrent requests both try to INSERT the first usageQuota row for a (userId, feature, periodStart) combo. On a P2002 unique-constraint violation, it re-fetches the now-existing row via findUniqueOrThrow instead of letting the error bubble up as an unhandled 500.

No other behavior changed — the quota-limit check (updateMany with count: { lt: limit }) still runs the same way after the row is resolved.

---

### 99. Login form, Verify form - submit button enabled when form is not submitting

**status: done**

**time: 24.07.2026**

- remove disabled state when form is not submitting for Submit buttons in Login and Verify components

---

### 100. UI/UX - Changes in Welcome Guide component

**status: done**

**time: 24.07.2026**

- Remove text "2-minutes" text from intro screen of welcome guide - can makes user want to close welcome guide straight away
- update images because now the cv optimization page has tabs and sidebar displays only items included in active tab

---

### 101. UI/UX - Keyword Gap section

**status: done**

**time: 25.07.2026 - 28.07.2026**

- Do we need all informations that are currently displayed?
- UI/UX improvements:
  - missing keywords should be visible more, its the most important part of this section,
  - matched keywords are taking too much space, display in pills,
  - make some sections collapsible to not display so much information at once,
  - add explanations to what acronym issues, underweighted keywords and fabrication warnings are,
- Acronym issues - implement replacing acronym keywords in optimized CV,
- Replace Keyword Gap with Keywords in the sidebar nav and Section card header.

---

### 102. Optimized CV is missing the position title (BE & FE)

**status: done**

**time: 29.07.2026 - 30.07.2026**

- in the extract-cv-data.prompt.ts we don't specify any property to hold position title that user might have in their cv, this needs to be added,
- if user has the position title in their CV and this data is extracted we need to include it in the optimized CV, position title should be displayed below the candidate's name

---

## 103. Sort and display missing keywords by importance

**status: done**

**time: 31.07.2026**

- display missing keywords that user likely has in the order of importance: Critical, High, Medium, Low

- display missing keywords that candidate doesn't likey has also in order of importance

---

### 104. Handle GDPR clause in CV

**status: done**

**time: 31.07.2026-02.08.2026**

If user is applying to jobs in the EU/EEA (or UK, under UK GDPR) it should have GDPR clause included in CV.

1. In the extract-cv-data.prompt.ts we don't specify any property to hold gdpr clause that user might have in their cv, this needs to be added, it should be of type eiher string or null.
2. If user has the gdpr clause in their CV and this data is extracted we need to include it in the optimized CV, it should be displayed at the bottom of last page.
3. All templates should also display the gdpr clause if it is precent.
4. In the export-footer component add checkbox with label gdpr clause, if user contains already a gdpr clause the checkbox should be checked, if there is no gdpr clause in the extracted CV then the checkbox should be unchecked. The checkbox should display in the title: "Include if you're applying to companies based in the EU, EEA, UK, or Switzerland"

5. If user selects this checkbox and doesnt have the clause in his cv a default gdpr clause should be added to the optimized CV, at the bottom of last page. Uchecking the checkbox should remove the clause from optimized CV.

6. Gdpr clause should be repeated on every page - implemented in template preview and pdf, in docx implemented displaying gdpr clause at the bottom of last page

The content of the clause should be:

I hereby give consent for my personal data included in this application to be processed for the purposes of the recruitment process, in accordance with Regulation (EU) 2016/679 (GDPR).

---

Research:
A GDPR clause on a resume is really only relevant if you're applying to jobs in the EU/EEA (or UK, under UK GDPR). Here's the quick breakdown:

Include it if:

You're applying to companies based in the EU, EEA, UK, or Switzerland
The job posting or application portal is in a European country
You're following a CV format common in countries like Germany, Poland, France, Spain, etc., where this clause is still customary (even though strictly speaking, GDPR consent isn't legally required just to submit a CV — legitimate interest usually covers it)

Skip it if:

You're applying in the US, Canada, or other non-GDPR jurisdictions — it'll look out of place and signal a template that wasn't localized
The employer already has a standard privacy notice covering applicant data (most large companies do, making the clause redundant)

If you do include it, keep it short, e.g.:

"I hereby give consent for my personal data included in this application to be processed for the purposes of the recruitment process, in accordance with Regulation (EU) 2016/679 (GDPR)."

One nuance: many HR/legal experts now consider this clause unnecessary even in the EU, since processing a job application is generally justified under "legitimate interest" or "steps prior to entering a contract" — not consent. So some updated CV guides actually recommend dropping it. If you tell me which country/market you're applying in, I can give you a more specific answer.

---

### 105. Security check - especially related to AI attacks

**status: done**

**time: 03.08.2026-05.08.2026**

- make security review of the app, fix issues,

- review app for the prompt injections or AI-specific attacks, get to know about security in terms of AI, what kind of attacks the app should be protected from - prompt injections

report is under that link:
https://claude.ai/code/artifact/b00de1f1-9afc-4a07-a847-a6ca3a77b98d?via=auto_preview

- implement things from security list that need to be fixed before launch

---

## 106. Job title match checked automatically

**status: done**

**time: 06.08.2026 - 09.08.2026**

- add job title match section inside keyword gap section
- allow updating or adding suggested job title to the optimized cv

Research:

Incorporate it into the existing Keyword Gap section, not a new one, it fits the existing pattern well:

- KeywordGapResult already has a suggestedPlacement: 'title' option on missing keywords — meaning the model already flags when a keyword should live in the job title, it's just not surfaced as its own thing today.
- The KEYWORD_GAP AI job already receives both texts: the CV's contact.position (extracted candidate title) and the job posting's jobTitle/jobDescription, via the seeded prompt in apps/opticv-be/prisma/seed.ts and PromptService's SHARED_CONTEXT. No new AI call is needed — this can be one more field in the existing structured JSON output the model already returns.
- The Keyword Gap UI (apps/opticv-web/.../components/keyword-gap/keyword-gap.ts) already renders the match score, matched/missing keywords, underweighted keywords, and acronym issues in one card — a "Job Title Match" sub-block at the top (right under the score ring, before the keyword lists) reads naturally as "here's your overall alignment, and here's specifically whether your title matches."

What the functionality should include

1. A jobTitleMatch field on KeywordGapResult (new type in datatypes.ts), something like:
   export type KeywordGapJobTitleMatch = {
   candidateTitle: string | null; // from CvStructuredData.contact.position
   targetTitle: string; // from JobApplication.jobTitle
   matchLevel: 'exact' | 'close' | 'mismatch';
   suggestedTitle: string | null; // AI-suggested title to use instead
   reasoning: string; // short explanation of the gap
   };
2. Prompt change: extend the KEYWORD_GAP prompt in seed.ts to also compare the candidate's current title against the job's title and return this block — reusing the same call rather than adding a second AI round-trip.
3. UI: a compact banner/row in keyword-gap.html, e.g. "Your title: Senior Backend Developer → Job wants: Staff Software Engineer" with a match badge (exact/close/mismatch) and a one-line reasoning.
4. Actionable fix (task #106 explicitly asks for this): a button "Use suggested title" that updates the title used in the optimized/exported CV — reusing the existing edit/override pattern already used for keywords and acronyms (keywordEdits map, apply-selections.ts), just targeting contact.position (and optionally the most recent experience[0].title) instead of a keyword string.
5. Score contribution (optional, worth deciding explicitly): whether title mismatch factors into matchScore/matchScoreBreakdown, or stays purely informational. Given title is one of the highest-weight ATS signals, I'd lean toward folding it into the score rather than leaving it decorative — but that's a product call worth confirming with you before implementing.

---

## 107. Setup Stripe in development/test mode

**status: done**

**time: 09.08.2026-11.08.2026**

- setup Stripe payments, for now in dev mode

https://www.youtube.com/watch?v=ag7HXbgJtuk

Plan for dev-mode Stripe setup (no real bank account needed — Stripe test mode works fully without one):

1. Stripe dashboard (test mode): create Products/Prices for BASIC/PRO tiers, get test API keys and a webhook signing secret. Test mode requires no bank account — only needed later when you enable live payments/payouts.
2. Backend: add STRIPE_SECRET_KEY/STRIPE_WEBHOOK_SECRET to development.env + Joi validation; create a StripeModule with StripeService (SDK client), a checkout-session endpoint, and a webhook endpoint (raw-body) that updates the Subscription row on checkout.session.completed / customer.subscription.updated / deleted.
3. Frontend: a "Upgrade" button that calls the checkout-session endpoint and redirects to Stripe Checkout; a billing/settings section showing current tier and a "Manage billing" link (Stripe customer portal).
4. Local webhook testing: Stripe CLI (stripe listen --forward-to localhost:3000/api/...) to forward events in dev.

---

## 108. Sync billing periods to Stripe, make FREE tier never renew

**status: done**

**time: 12.08.2026-13.08.2026**

In settings page we display 'Plan renews on' date, currently it always displays first day of next month date. Now that we have integrated Stripe payments we should display the currentPeriodEnd date from Subscription table.

The first day of the month logic for periodStart in usage_quotas table is incorrect now.
PeriodStart should be the same as currentPeriodStart from Subscriptions table.

CurrentPeriodEnd and CurrentPeriodStart should be synced with Stripe.

The FREE tier should only allow to use the specified limits and after that it should show information to upgrade plan, it should not renew each month. The currentPeriodEnd should be null for Free plan.
When user cancells subscription it goes to Free plan.

Update resets at and cancells at labels on settings page.

---

## 109. Handle Stripe webhook in staging environment on Render

**status: Done**

**time: 13.08.2026**

1. Register webhook in Stripe Dashboard.

Since staging is a real publicly reachable URL (not localhost), you don't need the CLI listener/forwarding trick at all — you can register it as a proper webhook endpoint:

- Stripe Dashboard → Developers → Webhooks → Add endpoint
- URL: https://opticv-app.onrender.com/api/stripe/webhook
- Select the events you handle: checkout.session.completed, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed
- Stripe gives you a stable signing secret for that endpoint — set that as STRIPE_WEBHOOK_SECRET in Render's env vars for the staging service
- Do this in test mode (toggle top-left in Dashboard) so you're using test API keys/cards, not live ones — assuming staging uses your sktest... key already

2. Add all Stripe env variables on Render.

3. Test payments on Render.

---

## 110. Handle PAST_DUE status in backend, frontend and Stripe dashboard

**status: done**

**time: 13.08.2026-14.08.2026**

PAST_DUE means a renewal invoice payment failed, but Stripe hasn't given up yet.

Stripe automates chasing the card holder. It does not automatically restrict what the app lets the user do — that's the application's responsibility.

Gap: PAST_DUE is stored but not enforced
status is written to the Subscription table and passed through into UserProfile (users.service.ts) for display only. There is no guard or check anywhere gating CV generation/premium features based on status !== 'PAST_DUE'. Today, a user whose card fails keeps full BASIC/PRO access indefinitely until Stripe eventually cancels the subscription outright (which could be weeks later) — no earlier feature-gating happens on the app side.

To do:

- Enforce feature gating based on subscription status, not just tier. Today a user whose Stripe subscription is PAST_DUE keeps full BASIC/PRO access indefinitely, because every quota/tier check reads subscription.tier and ignores subscription.status. Introduce an "effective tier" concept — tier is only honored when status is ACTIVE or TRIALING; otherwise the user is treated as FREE for all gated features Add effective tier when checking quota limits before running optimization and returning user usage limits.
- display "payment failed, update your card" banner in the frontend when status === 'PAST_DUE', pointing the user at the billing portal session (createPortalSession, stripe.controller.ts), since Stripe's portal lets customers update their payment method directly. Banner is fixed to top, below menu and closable.

---

## 111. Improve content of emails sent during auth process

**status: done**

**time: 14.08.2026 - 17.08.2026**

- Change text content of auth emails in Supabase:
  - signup confirmation email
  - otp pass code email
  - change email adress email

---

## 112. UI/UX - Export footer redesing

**status: done**

**time: 17.08.2026**

- currently there is too much elements in the export footer, it fits on big screen, but on smaller resolutions it gets cramped,
- On export footer display only a button for preview and button for export which opens dialog displayed in the right bottom side of the page. The dialog contains template settings, gdpr checkbox and export buttons grouped in 3 sections.

---

## 113 Bug - When App starts /me and /usage endpoints result in 401 errors

**status: done**

**time: 17.08.2026**

UserSettingsApiService's httpResources for /users/me and /users/me/usage fired eagerly on injection, racing ahead of Supabase's async session restoration — so authInterceptor sent them with no Authorization header, causing 401s. Fixed by adding a sessionReady signal to Supabase (set once INITIAL_SESSION fires, or immediately on the server where there's no browser session to wait for) and gating both resources' URLs on sessionReady() && currentUser(), so they only fire once a valid session exists.

---

### 114. UX/UI - Update images containing app ui

**status: done**
**time: 18.08.2026**

After changes in the ui some images require update:

- udate section with 3-step process on homepage with new images
- in tour guide modal update image containing export button

---

## Testing opinions

1. W dark mode czasem niektóre rzeczy wyglądają dziwnie albo w analizie nie widać w ogóle tekstu.
   -> Implement Dark mode, bc there are some issues if browser tries to enoforce dark mode itself

2. Fajne, że jest skills to aquire or omit.
3. Zabawny ten "Achievement-led" - taki bardzo do przodu, bo proponował mi zacząc od: Holder of three developer certifications, including...". No ale pewnie w jakichś korpo działa i są jeszcze dwie inne opcje do wyboru.
4. Fajne to: Original -> Rewritten i "why this works" w bulletach.

5. Wszystkie bullety są w jednym stylu, typu zwiększyłem coverage z 45% do 90%. Może jakoś to przemieszać z jakimś innym?
   ???? inny styl odpowiedzi / styl bullet pointów?

6. Te bullety faktycznie są jakieś takie za bardzo do przodu, bo np. z agile proponuje mi "Participated in Agile/Scrum ceremonies (daily stand-ups, sprint planning, retrospectives), reliably delivering [X] story points per sprint and contributing to continuous improvement initiatives." Te story pointy nic nie mówią prócz tego, że ktoś piszący taki punkt za bardzo chce. Story pointy zależą od mocno od zespołu i nie da się ich przetłumaczyć - czepiałbym się tego na rozmowie. 😃

7. Przypadkowo zamknąłem kartę w trakcie procesowania CV i miałem błąd "Some optimization results are unavailable for this stored optimization.". Wszystko z additional było puste. Pewnie trafiłem przypadkiem na jakiegoś buga.
   -> job z kolejnymi optymalizacjami są wysyłane po 3 na raz, jak któryś się zakończy to wysyłany jest kolejny do przeprocesowania, jak zamknąłeś appkę, to pewnie 3 ostatnie nie zdążyły się wysłać i wykonać

8. No i jak jest puste, to dosłownie, bo nie ma nic prócz tytułu sekcji. Można dać jakiś placeholder, że tego akurat brakuje i co dalej.
   -> jeśli jakiś job się nie wykonał to powinien być jakis placeholder + button Retry ponownie wykonujący danego joba w ramach istniejącego limitu wykonań

9. "Interview Prep" z traps bardzo fajne, ale ma mało pytań technicznych - bardziej takie miękkie i ogólne o konflikty w zespole albo jak wybrać dobrą bazę danych. Może dać jakiś zgrabny opis, że prócz tego przygotuj się też technicznie.
   -> albo dodać pytanie techniczne, albo jakiś opis, że interview prep przygotowuje do pytań miękkich, a techniczne pytania musisz sam przerobić

10. "Stress-Test Questions" też fajne i "Why do your job titles still include 'Junior' after many years — are you concerned about seniority?" mnie rozbawiło. 😃
11. Kolejne w tej sekcji nieźle trafione "I see AWS Certified Developer - Associate listed but no issuer/date — how have you applied cloud skills in projects?" - no kazali nam robić i faktycznie nie mam komercyjnych projektów w AWSie. (Teraz to w ogóle mi certyfikat wygasł, bo robię w Azure, ale to starsze CV. 😃 ), podobnie ""Your MongoDB certificates look strong — did you use MongoDB in production or mainly in learning?" - on nie jest "strong", bo to po kursie online (kilkutygodniowym z egzaminem na końcu), ale rekruter może tak spytać i faktycznie zrobiłem to kiedyś i wpisywałem żeby pokazać, że kojarze NoSQL, bo nie miałem w projektach.
12. Rekomendacje linkedinowe wyglądają sensownie.

13. Przycisk kopiowania w LinkedIn headline nie ma żadnego feedbacku. Pierdoła, ale przydałby się jakiś toast albo cokolwiek, że skopiowano.
    -> add toast confirming that LinkedIn Info was Copied

---

## 115. Implement Retry functionality if some optimalization section has not been processed or has no results

**status: done**
**time: 21.08.2026-24.08.2026**

- if some optimalization sections have no results, because there has been some error, or user might have close the app by mistake and not all jobs run, we should display Retry button and allow running this single job, don't consume quota limits for this,
- introduce 'not started' status for optimization prompts that have no results and display it in the section card header
- display info in the section card 'This section hasn't been processed yet.'

---

## 116. Display Toast message when user clicks button Copy in the LinkedIn section

**status: done**
**time: 25.08.2026**

- display message in toast 'Copied to clipboard' when user clicks Copy button in LinkedIn section and operation was successful

---

## 117. Implement CV builder feature

**status: done**
**time: 25.08.2026-18.11.2026**

- implement new feature - cv builder for users with no cv, allow them create one from scratch,
- use existing data models used in cvStructuredData

---

## 118. Prepare production environment

**status: done**
**time: 14.09.2026 - 24.09.2026**

- prepare all services, environments config and infrastructure for the production env
- deploy to hostinger

---

## 119: Billing Bug: one logical run costs four credits instead of one. A FREE user can never complete a single optimization.

## Bug - UI: a failed or never-arriving job leaves the card spinning with no error shown.

**status - done**

**time - 25.09.2026 - 06.10.2026**

The problem

cv-optimization.ts:846 loops over every active prompt type and calls the single-job endpoint once per prompt — four separate HTTP calls. The bulk /run endpoint exists but the UI never uses it.

Every one of those four calls independently runs the quota check (optimization.service.ts:159), and all four map to the same feature, CV_OPTIMIZATION. Your FREE tier allows 1. So:

- Call 1 (RESUME_AUTOPSY) → takes the 1 credit → 202 Accepted, job queued
- Call 2 (KEYWORD_GAP) → no credit left → 403 QUOTA_EXCEEDED
- Call 3 (SUMMARY_REWRITE) → cancelled, because in RxJS a single error tears down the whole stream

That's exactly the pattern you saw. The quota isn't broken — one run is being billed four times.

The stuck spinner is a second, separate bug. runOptimization only sets isProcessing = false when a completion event arrives (:878). The error handler at :884 just logs. So RESUME_AUTOPSY — whose request actually succeeded — spins forever if its result never arrives, and the three that failed never get their spinners cleared either.

So there are two real bugs:

1. Billing: one logical run costs four credits instead of one. A FREE user can never complete a single optimization.
2. UI: a failed or never-arriving job leaves the card spinning with no error shown.

How to fix it

For the billing bug, the clean fix is to make the frontend call the bulk endpoint /run, which already charges once and queues all four jobs (optimization.service.ts:85-132). That's what it was built for. You'd rework runOptimization to make one call, then open one SSE stream on the returned runId for all four results.

The alternative — charge only on the first prompt type server-side — would keep the frontend as-is but bolts special-case logic onto the quota service. I'd go with the bulk endpoint.

For the UI bug, the error handler needs to clear isProcessing for the affected prompt type and surface the message, so quota errors show as "you're out of credits" instead of an eternal spinner.

After implementation:
What changed

- Billing: a run now makes one call to the bulk /run endpoint for the four CV sections, so it uses one CV_OPTIMIZATION credit instead of four. Cover letter, interview prep and LinkedIn each get their own call. Each call has its own error handling, so one rejection no longer cancels the rest.
- Stream closing (server): the event bus now records how many jobs each run queued and which prompt types have reported, counting each prompt type once so a BullMQ retry can't close the stream early. The stream closes when every job has reported, or after 180 s with no events. The run-complete message includes a timedOut flag.
- Stream closing (client): the connection stays open until run-complete instead of closing after the first resul
- No stuck spinners: a rejected request, a failed job, a dropped connection or a timeout now stops the spinner and shows a message on the card with role="alert". There are separate messages for out of credits, not on your plan (LinkedIn on FREE) and generic failures. Retry is hidden for cards that timed out, since their database row is stuck in PROCESSING and the retry endpoint would reject it.

Where I went beyond or away from the plan

- A timed-out run-complete reaches the component as an OptimizationStreamTimeoutError, because a completed stream can't carry data.
- The event bus deletes a run's record once it completes, so runs nobody streams don't pile up in memory.
- If a stream closes normally while a card is still spinning, that card is marked failed. This covers the "no card left spinning" requirement for every ending.
- Retry now uses the same handling as a normal run, so a failed retry also shows its error.
- The "hasn't been processed yet" text is hidden when an error message is showing.

Things you should know

1. You can get around quota with Retry. This was already there, but it's more visible now. When a trigger is rej no result, so the Retry button appears. The retry endpoint is free and accepts results that don't exist yet, so a FREE user who hits the limit can click Retry and get the section anyway. I didn't change this because it's outside the plan, but it should probably be a follow-up task.
2. Failed cards show the raw backend error text (e.g. "Prompt not found for type: …"), as the spec asked. You may want friendlier wording.
3. Results that arrive before the client opens the stream are still lost, as before. Now those cards show the timeout message after 3 minutes instead of spinning forever.
4. nx format:check flags about 314 files locally, including mine, but only because of Windows CRLF line endings in the working copy. Checking with line endings ignored, all changed files pass, and git converts them to LF on commit. docs/tasks-list.md (your own edit) also fails the check; I left it alone.
5. One unrelated frontend test (export-footer.spec.ts) timed out once and passed on re-run.

---

## 120. Include LinkedIn optimization in the FREE plan

**status - done**
**time - 07.10.2027**

Include the LinkedIn optimization in the Free plan - allow 1 run

---

## 121. Upstash Redis - reduce Redis command usage (BE)

**status: done**

**time: 12.10.2026**

**Problem**

Upstash Redis runs out of free-tier credits after a few days. Upstash bills per command (500K/month on the free tier), and the backend sends commands to Redis around the clock, even with no users and no jobs:

- The BullMQ worker (`@Processor('optimization')`) runs inside the Nest process and polls Redis all the time: a blocking wait for new jobs, renewed every few seconds, plus a stalled-job check on a timer. This idle polling uses most of the credits.
- `ThrottlerStorageRedisService` (`app.module.ts`) uses the same Redis instance on every API request.
- Neither the `optimization` queue (`optimization.module.ts`) nor any `queue.add(...)` call in `optimization.service.ts` sets `removeOnComplete` / `removeOnFail`, so completed and failed jobs stay in Redis forever.
- When the process restarts mid-job, the job is retried (`attempts: 2`) and can go through the stalled-job check again, which adds more commands.

Not fixed by task 119, which only changed billing and the UI spinner / Retry behaviour.

**To do**

- Add `defaultJobOptions` to `BullModule.registerQueue({ name: 'optimization' })`:
  - move `attempts: 2` and `backoff: { type: 'exponential', delay: 2000 }` there and remove them from the three `queue.add(...)` calls in `optimization.service.ts`
  - set `removeOnComplete` (e.g. keep for 1 hour / last 100 jobs)
  - set `removeOnFail` (keep longer for debugging, e.g. 3–7 days)
- Raise the worker's `stalledInterval` and `drainDelay` in the `@Processor('optimization', { ... })` options (`optimization.processor.ts`). Read them from env/config like `BULLMQ_CONCURRENCY`, add them to `config/validation.ts` and to all `config/env/*.env` files.
- Decide where the throttler stores its counters: keep Redis, or switch to in-memory storage while only one backend instance runs (at least on dev/staging).
- Update/add backend unit tests for the queue and worker options.
- Check the Upstash dashboard command count for a day before and after the change.
- Decide separately: move to a Redis plan with a flat monthly price (e.g. a small always-on instance) instead of Upstash's per-command pricing, because an idle BullMQ worker keeps polling no matter how it's tuned.

**Acceptance criteria**

- Completed and failed jobs are removed from Redis after the configured age/count.
- An idle backend (no traffic, no jobs) sends noticeably fewer commands per day than before.
- Optimization runs, retries and SSE results still work as before.

**Manual Tests**

Two manual checks to do:

1. A smoke test with Docker Redis: start an optimization, retry a section, reopen a finished run.
2. Confirm that finished jobs disappear from bull:optimization:\* after the configured time.

To confirm that finished jobs disappear from bull:optimization:\* after the configured time do the following steps:

Use your local Docker Redis with short retention values and watch the keys with redis-cli.

One thing to know first: BullMQ doesn't delete old jobs on a timer. It cleans up when another job finishes. So a completed job older than the configured age only disappears once a later job completes, and the same applies to failed jobs. That's why the test below runs two optimizations.

1. Set short retention values temporarily in apps/opticv-be/config/env/development.env:

BULLMQ_REMOVE_ON_COMPLETE_AGE=30
BULLMQ_REMOVE_ON_FAIL_AGE=30

2. Start Redis and the app:

docker compose up -d redis
npm run start-be:dev
npm exec nx serve opticv-web

3. Run an optimization in the UI, then check that the settings were stored on the jobs. This gives you proof right away, without any waiting:

docker compose exec redis redis-cli ZRANGE bull:optimization:completed 0 -1
docker compose exec redis redis-cli HGET bull:optimization:<jobId> opts

The first command lists the IDs of completed jobs. The second should return something like {"attempts":2,"backoff":{...},"removeOnComplete":{"age":30,"count":100},"removeOnFail":{"age":30}}. If removeOnComplete and removeOnFail are there, your config reached the queue.

4. Check that completed jobs get removed:
1. Note the job IDs in bull:optimization:completed.
1. Wait more than 30 seconds.
1. Run one more optimization, or retry a single section.
1. Run the ZRANGE command again. The old IDs should be gone, and EXISTS bull:optimization:<oldJobId> should return 0. Only the newest jobs remain.

1. Check failed jobs (optional). Make a job fail both attempts, for example by setting OPENAI_API_KEY to an invalid value and restarting the backend. Run an optimization and check ZRANGE bull:optimization:failed 0 -1. Wait more than 30 seconds, trigger another failure, and check again: the old failed IDs should be gone.

1. Clean up:

- Set the retention values back to 3600 and 604800.
- Restore OPENAI_API_KEY if you changed it.
- Restart the backend.

To check the count limit as well, set BULLMQ_REMOVE_ON_COMPLETE_COUNT=3 and leave the age high. After a run that completes several jobs, ZCARD bull:optimization:completed should stay at 3 or fewer.

Jobs created before this change don't carry the new settings, so they never get removed automatically. If your local Redis has old leftovers, either ignore those IDs or start clean with docker compose exec redis redis-cli FLUSHALL. That command wipes everything in Redis, so run it only against your local instance, never Upstash.

---

## 122. BUG - App is displayed in dark mode even though the dark mode is not yet implemented (FE)

**status: done**
**time: 14.10.2026**

PrimeNg components currently follow the operating system's dark/light setting by default, so if user has the system set to dark mode, the components in the app will also be displayed in dark mode, even though the dark mode is not yet implemented and it doesn't look good.

Turn off that behaviour so that app is always displayed in light mode until the proper dark mode is implemented.

Set PrimeNG's darkModeSelector option. It defaults to 'system', which is why PrimeNG follows the OS setting. Change it to false.

There's a second source of OS-driven dark mode. layout/footer/footer.html uses Tailwind dark: classes (dark:bg-neutral-800/50, etc.). In Tailwind 4, those also follow the OS setting by default, so the footer would still turn dark on a dark-mode OS. To make them use the same class, add this to src/styles.css after @import 'tailwindcss';:

@custom-variant dark (&:where(.app-dark, .app-dark \*));

With both changes, the whole app stays in light mode no matter what the OS is set to.

---

## 123. Prepare to go live with the payments in Stripe

**status: done**
**time: 14.10.2026-15.10.2026**

All the documentation is in the file: /docs/stripe-payments-live.md

Plan:

1. Get the live price IDs

Copying products to live mode creates new price IDs, so your sandbox price\_... values won't work in live mode.

- In the Dashboard, switch to live mode → Product catalog → open each product → copy the price ID, not the product ID.
- Check that each price is recurring and has the right amount, currency and interval.
- These IDs go into STRIPE_PRICE_BASIC and STRIPE_PRICE_PRO. StripeService.priceIdToTier() matches webhook events to tiers using exactly these values. If one is wrong, users pay but their tier never updates; you'd only see an "unknown price id" line in the logs.

2. Get a live API key

- In live mode, go to Developers → API keys.
- I recommend a restricted key (rk*live*...) over the full sk*live*... secret key. The backend only needs:
  - Write: Customers, Checkout Sessions, Customer portal
  - Read: Subscriptions
- The key goes into STRIPE_SECRET_KEY.

3. Create the live webhook endpoint

Developers → Webhooks → Add endpoint, in live mode:

- URL: https://api.opticv.net/api/stripe/webhook (the controller is stripe and the route is webhook, under the global /api prefix).
- Events: checkout.session.completed, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed
- API version: choose 2026-07-29.dahlia, the version the code is pinned to in stripe.service.ts:39. The handlers read newer payload fields like invoice.parent.subscription_details and the period dates on subscription items. If the endpoint uses an older version, those fields are missing and renewals silently stop syncing.
- Copy the endpoint's signing secret (whsec\_...) into STRIPE_WEBHOOK_SECRET.

4. Set the live Dashboard settings

Sandbox settings don't carry over to live mode. Set these in live mode:

- Customer portal (Settings → Billing → Customer portal): save a configuration. Without one, createPortalSession fails in live mode, which breaks the "Manage billing" button and the past-due banner. If you allow plan switching there, add both live products.
- Payment retries and dunning (Settings → Billing → Subscriptions and emails): Smart Retries, failed-payment emails, and what happens after the last retry (cancel the subscription vs mark the invoice uncollectible). Your code expects cancellation, which fires customer.subscription.deleted.
- Customer emails: receipts and upcoming-renewal reminders.
- Payment methods: keep to cards and other methods that confirm instantly. handleCheckoutSessionCompleted sets ACTIVE without checking payment_status, so a method that settles later would unlock paid features before the money arrives (this gap is already noted in docs/stripe.md).
- Public details and branding: business name, support email, statement descriptor, logo and colours. These appear on Checkout, invoices and card statements.
- Tax: decide on VAT before you take real money. Selling digital subscriptions to EU consumers usually means charging VAT (often through OSS). The code doesn't use Stripe Tax (automatic_tax) yet. Turning it on is a small code change, but whether you need it is a business/accounting decision.

5. Update production config only

- Put the 4 live values in the production environment variables on your host (Hostinger), as described in docs/production-deployment-plan.md §1. Setting them in production.env alone isn't enough.
- Keep development and staging on sandbox keys, prices and webhook secrets. Never put live keys in development.env or commit them.
- Restart or redeploy the backend. If a key is missing, Joi validation stops the app from starting.

6. Clear sandbox Stripe IDs from the production database

getOrCreateCustomer() reuses stripeCustomerId if the row already has one. If any user in the production database was created while it used sandbox keys, their stored cus*..., sub*... and price\_... IDs don't exist in live mode. Checkout would then fail with "No such customer." Before launch:

- Set stripeCustomerId, stripeSubscriptionId and stripePriceId to null for those rows.
- Reset their tier to FREE.

If production uses a brand-new Supabase project (the deployment plan suggests this), there's nothing to clean up.

7. Test with a real purchase

1. Buy the cheapest plan with your own real card.
1. Check that the webhook endpoint's delivery log shows 200 for each event.
1. Check that your Subscription row has the live IDs, the correct tier and ACTIVE.
1. Open the billing portal from Settings and cancel. Confirm cancelAtPeriodEnd is updated.
1. Refund yourself from the Dashboard.

Finally, turn on 2FA for your Stripe account if it isn't already, since it now handles real money.

---

## 124. Prepare payments for limited number of beta testers - 100%-off promotion codes

**status: done**
**time: 15.10.2026**

Prepare a 100%-off promotion code with a redemption cap

In the Stripe Dashboard (test mode first, then again in live mode):

1. Create a coupon: 100% off, duration "repeating" for however long the beta lasts (for example 3 months), and limited to the Basic product so it can't be used on Pro.
2. Create a promotion code on that coupon, for example OPTICV-BETA. Set max redemptions to the number of testers (for example 20) and optionally an expiry date. The redemption cap is your limit on the number of testers.
   - If you want a code that can't be passed around, create one single-use code per tester instead (max redemptions = 1 each).

In the code, createCheckoutSession in apps/opticv-be/src/app/stripe/stripe.service.ts needs two extra options:
allow_promotion_codes: true, // shows a "Add promotion code" field in Checkout
payment_method_collection: 'if_required' // no card needed when the total is €0

That's all. The rest of your webhook flow already handles it:

- checkout.session.completed and invoice.paid set the user to tier: BASIC, status: ACTIVE, with billing periods synced from Stripe, so quotas work as for a paying user.
- When the coupon runs out, Stripe tries to charge. A tester who has added a card in the Billing Portal becomes a paying customer automatically. One who hasn't gets invoice.payment_failed → PAST_DUE, and your effective-tier logic in optimization.service.ts already treats them as FREE. After Stripe's retries, customer.subscription.deleted moves them back to FREE.

Trade-off: in Stripe and in your DB, testers show up as ACTIVE subscribers at €0, not as "trialing". Your revenue reports will include €0 subscriptions.

---

## 125. Enable RLS in Supabase production database

**status: done**
**time: 15.10.2026**

Enable Security RLS for all tables in Supabase production database.

Current setup makes this easy to do safely. Here's what I checked in the repo:

- The frontend never queries tables directly. There are no supabase.from(...), .rpc() or .storage calls in opticv-web. Supabase is only used for auth.
- The backend connects through Prisma as the postgres role (that's the user in DATABASE_URL in every env file). That role owns the tables and bypasses RLS.

So you can turn RLS on for every table without adding any policies. With RLS on and no policies, the anon and authenticated roles can't read or change any rows through Supabase's auto-generated REST and GraphQL APIs. Right now, anyone with your public anon key can read and change these tables through that API. Prisma keeps working because it connects as postgres.

Recommended: do it as a Prisma migration

A migration applies the same change to dev, staging and production, and it's recorded in git.

1. Create an empty migration (run from apps/opticv-be, against dev):
   cd apps/opticv-be
   npm exec prisma migrate dev -- --create-only --name enable_rls
2. Put this in the generated migration.sql:
   -- Enable RLS on all tables in public. No policies = deny-all for anon/authenticated
   -- (Supabase Data API). The backend connects as postgres, so Prisma is unaffected.
   ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "subscriptions" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "cv_documents" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "job_applications" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "optimization_results" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "prompt_versions" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "usage_quotas" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "usage_logs" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "\_prisma_migrations" ENABLE ROW LEVEL SECURITY;
   (\_prisma_migrations also sits in public, so the API exposes it too.)
3. Apply it to dev with npm exec prisma migrate dev and check the app still works.
   Or in case there are migrations on other branches (branch with cv-builder) which are not yet merged to dev then run:
   npm exec prisma migrate deploy
4. Roll it out from the workspace root:
   npm run prisma:migrate:staging
   npm run prisma:migrate:production

Check it worked

In the production Supabase SQL Editor:
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
Every row should show true. The red "RLS disabled" warnings under Database → Advisors → Security Advisor should also go away. Then confirm the API is locked by calling GET https://<project>.supabase.co/rest/v1/users with the anon key as the apikey header. You should get back [].

Things to keep in mind

- New tables don't get RLS automatically. When you add a model, add ENABLE ROW LEVEL SECURITY to that migration. You could also add a line about this to CLAUDE.md so it doesn't get forgotten.
- Optional extra step: if you never plan to use the Data API, you can also run REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;. Another option is to remove public from the exposed schemas in Settings → API.
- Do not use FORCE ROW LEVEL SECURITY. It would apply RLS to the owner as well, and Prisma would stop working.
- You'd need policies only if the frontend ever starts querying tables directly with the Supabase client. Then you'd write per-table policies such as USING (auth.uid() = user_id).
- Quick-click alternative: you can enable RLS per table in the dashboard (Table Editor → table → Enable RLS). But that change wouldn't be recorded in your migrations, and staging and production could drift apart.

When 117-cv-builder ships later

- Merge dev into 117-cv-builder before you finish that branch, so it picks up the RLS migration. Otherwise prisma migrate dev will report drift on that branch too, just from the other side.
- The CV Builder migration will be older than the RLS one but applied after it in production. That's fine: migrate deploy applies every migration that hasn't run yet, whatever its date. That migration only changes a column and an enum, so RLS doesn't affect it.
- Any new table added on that branch (or later) needs its own ALTER TABLE … ENABLE ROW LEVEL SECURITY line in its migration. RLS doesn't turn on automatically for new tables.

---

## 126. Create privacy policy and terms of service

**status: done**
**time: 16.10.2026 - 17.10.2026**

1. Create privacy policy, add /privacy-policy route
2. Create terms of service, add /terms-of-use route
3. Add links to both legal pages in the footer
4. On login page add note about agreeing to terms of use and privacy policy with links to both pages
5. Add url of both legal pages in the Stripe Dashboard (Settings -> Business -> Business Details -> Public Details -> Edit: Privacy Policy URL and Terms of service URL)

---

To write both documents I need two kinds of input: facts about how the app handles data, which I mostly got from the code, and facts about you as the operator, which only you can give me.

What the code already shows

┌──────────────────────┬────────────────────────────────────────────────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Area │ What I found │ Why it matters │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Account data │ Email, display name, avatar, Supabase ID (User model). Login is passwordless OTP through Supabase, │ Supabase and Resend are processors │
│ │ with emails sent through Resend SMTP │ │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ CVs and job │ Uploaded CVs (stored in Cloudflare R2), parsed text, job descriptions, optimization results, cover │ CVs are personal data and can contain sensitive data (photo, date of birth, health, nationality) │
│ applications │ letters, interview prep │ │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ AI processing │ OpenAI (gpt-4o plus extraction models) │ The policy has to say that CV content goes to OpenAI, whether it's used for training (it isn't by │
│ │ │ default on the API), and that it's a transfer outside the EU │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Payments │ Stripe subscriptions (FREE/PRO tiers, promo codes) │ Stripe is a controller/processor. The terms need pricing, renewal, cancellation and refund rules │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Analytics │ PostHog EU (eu.i.posthog.com) with pageviews │ Uses cookies, so you probably need a cookie consent banner │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Error monitoring │ Sentry on the frontend and backend, Session Replay records 10% of sessions and 100% of sessions │ Must be disclosed. Check that replay masks CV text on screen │
│ │ with errors (apps/opticv-web/src/main.ts:40) │ │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Infrastructure │ Hostinger (app and API), Supabase Postgres, Upstash Redis │ Hosting providers and the regions they run in │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Usage tracking │ UsageLog / UsageQuota │ Your legitimate interest and quota enforcement │
├──────────────────────┼────────────────────────────────────────────────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ User rights │ DELETE /users/me exists, so account deletion is supported │ Covers the right to erasure. I'll check what it actually deletes (R2 files, Stripe customer) │
└──────────────────────┴────────────────────────────────────────────────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────────────┘

What I need from you

About you as the operator

1. Who is the legal entity: you as a sole trader (JDG), a company, or a private person? I need the name, address, NIP/REGON/KRS if you have them, and a contact email for privacy requests.
2. Which country you operate from. I'm assuming Poland, which means GDPR plus Polish law. In Poland the terms of use legally have to be a regulamin under the act on providing services electronically (ustawa o świadczeniu usług drogą elektroniczną), with specific required content.
3. Which language(s) the documents should be in: Polish, English, or both.

About the service 4. Who your users are: consumers only, or businesses too? Any minimum age (I'd suggest 16 or 18)? 5. Pricing model: PRO price, billing period, whether you offer trials, and your refund policy. EU consumers have a 14-day withdrawal right for digital services. You can only waive it if the user explicitly consents at checkout, and Stripe Checkout has a consent_collection option for that. 6. Data retention: how long you keep CVs and results after upload, after the account goes inactive, and after deletion. Also whether you want to keep invoices for 5 years, as Polish tax law requires. 7. Whether OpenAI is the only AI provider, or Anthropic/Gemini fallbacks are planned. 8. Whether you send marketing emails or only transactional ones. 9. Any disclaimers you want: AI output may be inaccurate, no guarantee of getting a job, the user is responsible for the truthfulness of their CV, acceptable use rules.

Important caveat

I can write solid drafts based on the real data flows above, but I'm not a lawyer. Since you take payments from EU consumers and process CVs with AI, have a lawyer review the drafts before launch. That review is usually cheap.

Proposed next steps

Once you answer the questions, I can:

1. Write the Privacy Policy and Terms of Use, plus a short cookie policy section.
2. Add /privacy-policy and /terms-of-use pages to opticv-web, link them from the footer, the login page ("By continuing you accept…") and Stripe Checkout.
3. Optionally add a cookie consent banner that gates PostHog (and Sentry Replay) until the user accepts.

If you'd like, I can start drafting now with placeholders like [COMPANY NAME] and you fill them in later.

※ recap: You're creating a privacy policy and terms of use for OptiCV; I've mapped the app's data flows (OpenAI, Stripe, PostHog, Sentry, Supabase). Next, answer my questions about your legal entity, country, language, pricing, refunds and data retention, or I'll draft with placeholders. (disable recaps in /config)

❯ 1. Legal entity is a private person, Monika Dembek, opticvapp@gmail.com, adress: 85-133 Bydgoszcz, Lenartowicza 22/4. 2. I operate from Poland, but my main clients will be english speaking people, probably mostly from US or UK. 3. The document should be in English, as both the app and landing page prepared earlier to promote the app are in English. 4. My users will be at the beginning consumers only. Is specifying minimum age required for an app that helps people optimize their CV? 5. Pricing model: Free plan, and 2 paid tiers basic and pro which are subscription billed monthly. I don't have implemented any withdrawal functionality. Is it required? Can it be ommited? 6. Data retention is not specified yet for inactive accounts. What do you recommend should be done with inactive accounts? When user deletes their account all their data is deleted from database and from Cloudflare. 7. For now OpenAI is the only AI provider. 8. I plan to send some informational emails, regarding new features in the app and some emails with some job hunting tips. 9. Suggest disclaimers appropriate for my kind of app.
Write the Privacy Policy and Terms of Use, plus a short cookie section. Also add /privacy and/terms pages and link them from footer, the login page and stripe checkout

---

I've written both documents as /privacy and /terms pages in the app. The cookie section is part of the privacy policy. Both pages are linked from the footer, the login page and Stripe Checkout. Frontend tests pass (56 files) and lint shows no errors. Backend typecheck shows errors only in files I didn't touch (cv.service.ts, users.service.ts, job-application.service.ts), so they appear to be pre-existing. These are good drafts based on how the app actually handles data, but a lawyer should review them before launch.

Your questions

Is a minimum age required? No law requires one for this kind of app, but you should set one. Without it, you'd be handling children's data under COPPA (US, under 13) and Polish rules on consent (under 16), and minors can't validly buy subscriptions. I set 16+ to use the app, and under-18s need a parent's permission for paid plans.

Can the 14-day withdrawal right be omitted? No, not for EU or UK consumers: it's mandatory and can't be waived in the terms. You don't need to build anything for it, though. I wrote it as "email us within 14 days of your first payment and get a full refund", which you issue manually from the Stripe Dashboard. The Terms include the model withdrawal form the law requires. A full refund is easier to handle than calculating a partial one. Monthly renewals don't restart the 14 days.

What should happen to inactive accounts? I recommend deleting them after 24 months without a sign-in, with an email warning 30 days before. Because this isn't built yet, the policy says "we may delete", so it doesn't promise something the app doesn't do. A scheduled cleanup job would be worth adding.

What disclaimers fit your app? Section 9 of the Terms covers:

- AI output can be wrong, so always review it.
- The user is responsible for a truthful CV and should only add keywords for skills they really have.
- The ATS score is an estimate and doesn't copy any particular employer's system.
- There's no guarantee of interviews or job offers.
- It's not professional advice.
- Output may not be unique.

The Terms also have acceptable-use rules, including no fake credentials and no multiple accounts to get around limits.

What changed:

- New pages: features/legal/privacy-policy/ and features/legal/terms-of-use/, with tests and a shared legal.css that also works in dark mode.
- Routes: /privacy-policy and /terms-of-use in app.routes.ts. Both are public.
- Footer: a "Legal" section with both links.
- Login: "By continuing, you agree to our Terms of Use and acknowledge our Privacy Policy." The links open in a new tab, so the email the user typed isn't lost.
- Stripe Checkout (stripe.service.ts): a required checkbox for accepting the terms, with text linking both documents and confirming that the plan starts immediately, renews monthly and carries the 14-day refund.

Before you deploy

1. Set a Terms of Service URL in Stripe, in both test and live mode (Dashboard → Settings → Public details), to https://app.opticv.net/terms. Without it, Stripe rejects every checkout session, because the new required checkbox needs that URL.
2. Deleting an account doesn't cancel the Stripe subscription (users.service.ts:230), so a user who deletes their account keeps getting charged. For now the Terms tell users to cancel first, but this should be fixed in code. I can do that.
3. Add a cookie consent banner. The policy says analytics cookies are used only with consent where the law requires it. PostHog currently loads without asking, so EU and UK users need a banner (or PostHog's cookieless mode).
4. Turn "Product updates" emails off by default. Your feature announcements and job-hunting tips count as promotional emails, and Polish law requires opt-in for those, but productUpdatesEnabled defaults to true. Also add an unsubscribe link to those emails.
5. Fill in the gaps I couldn't verify: the Supabase and Upstash regions (the policy currently says "EU or US" => USA). Also check that the retention periods match your Sentry and PostHog plans (I wrote 90 days and 24 months => 30 days and 12 months).

Outside the documents, but worth checking

- Your address will be public. Polish law requires your address on the site, and it's on both pages. A virtual office address is a common alternative if you'd rather not show your home address.
- Unregistered activity limit. As a private person you can run this as działalność nierejestrowana only while revenue stays under the quarterly limit (225% of the minimum wage). Above that you have to register a business.
- UK VAT. Sellers based outside the UK must register for UK VAT from the first sale of digital services to UK consumers. Stripe Tax can handle this.
- UK representative. UK GDPR may require a UK representative because you process CVs of UK users.
- Landing page. opticv.net isn't in this repo, so add footer links there yourself.

---

## 127. Add cookie consent banner

**status: done**
**time: 17.10.2026 - 18.10.2026**

Add a cookie consent banner. The policy says analytics cookies are used only with consent where the law requires it. PostHog currently loads without asking, so EU and UK users need a banner (or PostHog's cookieless mode).
Implement the functionality to start PostHog only after the visitor accepts analytics cookies, display the banner until user chooses.

How it works now:

- First visit: the banner appears at the bottom with equal Accept and Reject buttons and a link to the cookies section of the privacy policy. PostHog doesn't start, and any ph\_\* data left from an earlier Accept is deleted.
- Accept: PostHog starts once, with your existing settings. If the user rejected earlier in the same session, tracking simply resumes.
- Reject: PostHog never starts. If it was already running, tracking stops and its stored identifiers are deleted, with no page reload.
- Changing the choice later:
  - a "Cookie settings" button in the footer, next to the legal links;
  - a "Cookie settings" button at the end of section 11 of the privacy policy;
  - an "Analytics cookies" toggle in a new "Privacy" section on the Settings page.

  When reopened from either button, the banner moves keyboard focus into itself and returns it to that button after the choice.

---

## 128. Turn "Product updates" emails off by default

**status: done**
**time: 18.10.2026 - 19.10.2026**

Turn "Product updates" emails off by default. Your feature announcements and job-hunting tips count as promotional emails, and Polish law requires opt-in for those, but productUpdatesEnabled defaults to true.
When preparing the promotional emails remeber about adding an unsubscribe link to those emails.

- prepare migration where productUpdatesEnabled in Notifications table is set to false by default
- run migration in dev:
  npm exec prisma migrate deploy
  npm exec prisma generate
- run migration in staging and production environments
  npm run prisma:migrate:staging
  npm run prisma:migrate:production
- in frontend in settings set productUpdatesEnabled to signal false as a default value for the toggle control before we get the values from backend

---

## 129. Update Privacy Policy with information about Google Analytics used in the landing page.

**status: done**
**time: 19.10.2026**

Update privacy policy with information about Google Analytics used on landing page.
Compare privacy policy from landing page https://opticv.net/privacy-policy/ and add information about google analytics used on landing page.

---

## 130. Automatically cancel Stripe subscription when account is deleted

**status: done**
**time: 20.10.2026**

Deleting an account doesn't cancel the Stripe subscription (users.service.ts:230), so a user who deletes their account keeps getting charged. For now the Terms tell users to cancel first, but this should be fixed in code.
When deleting user account first check user's subscriptions in Stripe and delete them all. If error occurs during cancelling the subscription throw 500 Internal Server error to abort deleting account without canceling the subscriptions first.
On frontend when user clicks button to delete account and is on a paid plan then show in the confirmation dialog message that all subscriptions will be canceled.

---

## 131. Handle return url in the app when user navigates from landing page pricing table to the app settings page in order to buy subscription but is not logged in

**status: done**

**time: 20.10.2026-21.10.2026**

User navigates to the app by clicking button in the landing page in pricing table and should be navigated to settings page, but if user is not logged in it will be navigated to the login page not the settings page where user can buy a subscription.
One problem in the app is worth knowing about first. /settings is protected by authGuard (opticv-app/.../core/auth/guards/auth-guard.ts). For a logged-out visitor it redirects to plain /login and doesn't remember where they came from. Most people clicking "Get Pro" on the landing page won't be logged in, so they'll sign in and land on the default page, not settings. The click still works, but it breaks the purchase path.

Add a return URL in the app: have the guard send them to /login?returnUrl=/settings, then redirect there after login or after the verify step. This is a small change and also fixes any other deep link into the app.

---

## 132. Move buttons for Resume Analysis and Additional materials back to sidebar

**status: done**
**time: 10.11.2026-11.11.2026**

Currently in the cv-optimization page the buttons for Resume Analysis and Additional Materials are placed below the Job Posting section and when user scrolls down the page he cannot see them so the user might not even know how to get to the Additional Materials page if the button is not visible and it is not on the sidebar.

Display on the sidebar 3 groups: Job Posting, Resume Optimization and Additional Materials and display all the belonging menu items to these groups.
In tme main CV-optimization page display on top 3 tab buttons for the same groups and below display only the section cards that belog to the selected tab panel.

---

## 133. Add button or link to go to landing page from app

**status: done**
**time: 11.11.2026**

We need a way to go from app to landing page. Add a button in the menu or in the footer so user can click it and go back to landing page.

Add an "About OptiCV" link to the footer (apps/opticv-web/src/app/layout/footer/footer.html).

- The footer renders on every route (guest and authenticated), so the link is always reachable.
- It's unobtrusive and doesn't compete with the header's primary nav (Dashboard / Upload CV / Optimize CV).
- The footer already has a <nav aria-label="Legal"> and external social links, so it fits the existing pattern.

Implementation: a plain anchor next to the legal links:
<a href="https://opticv.net" target="_blank" rel="noopener noreferrer">About OptiCV</a>
styled like the existing footer links. Optionally add rel="noopener noreferrer" to the two social links, which currently lack rel.

---

## 134. Create pricing page

**status: done**
**time: 11.11.2026**

Create a dedicated /pricing page that compares plans.

- The pricing page should be available to everyone, no only the logged in users.
- Add Pricing menu item to the top header.
- Pricing page should show Free, Basic, and Pro with their quotas, and the buttons would use the existing Stripe upgrade flow.
- Settings page should link to it instead of holding the only upgrade UI.

Take the pricing info from the landing page https://opticv.net/pricing/

---

## 135. Implement user menu in avatar

**status: done**
**time: 11.11.2026**

Replace the avatar-to-settings shortcut with a small user menu.

- Entries should be: Plan & billing (showing the current tier, with Upgrade or Manage subscription), Profile with options to go to Account settings and Sign out.
- This makes cancel and manage-billing reachable in two clicks from anywhere.
- Remove the current sign out icon button from top header, and move it inside the menu

---

## 136. Show limits usage on the pages where limits matter

**status: done**
**time: 12.11.2026**

Display a usage nudge on the pages where limits matter.

- On the dashboard page show monthly usage for the optimizations run and stored cvs, show "2 of 3 optimizations used" with an upgrade link when the user is near or at the limit.
- On the upload page also show monthly usage of stored cvs
- When a user hits a quota, show an upgrade prompt rather than only an error. People are most likely to upgrade at that moment.

Settings already shows quota progress bars, so that data should be reusable.

---

## 137. Show small tier badge on the avatar

**status: done**
**time: 12.11.2026**

Show a small tier badge (Free/Basic/Pro) next to the avatar for logged-in users.

---

## 138. CV Builder - CV names + unified "My CVs" table

**status: done**
**time: 18.11.2026 - 23.11.2026**

1. Allow naming cvs that were built inside the app and the ones that were uploaded.
   Add default name to the CV document and allow renaming cv documents in dashboard.
   Reorganize CV table in the dashboard. Remove columns that for the built cv have no values.

@docs/cv-naming-plan.md

2. Add can deactivate guard in the cv-builder route to prevent losing unsaved changes.
3. Add cancel button in the cv-builder route.

---

## 139. CV Builder - add export cv dialog

**status: done**
**time: 20.11.2026-24.11.2026**

In the cv builder feature add export cv dialog similar to the one in the cv-optimization page.
Allow user to select template and accent color.
Keep the same limits as in the cv optimization page regarding the available templates for given subscription tier.
Allow user to export created cv to pdf and docx.
Don't implement the compliance section in the export dialog, as we already have the gdpr section in the cv builder form.

---

## 140. Check CV_BUILDER limit before creating new cv in the app, changes in TIER_LIMITS and displayed stats

**status: done**
**time: 28.11.2026**

1. Change maxStoredCvs values in Basic plan to 30 and in Pro plan to 50.
2. In the dashboard in the first stats card display related to cvs stored display current number ofcvs stored / allowed number of stored cvs for current TIER that user is on.
3. In the 'Usage this month' stats card replace second value of 'n cvs of n CVs stored' with the data displaying this month usage of CV_BUILDER limit, meaning how many CVs user has build in the app during the current billing period.
4. 'Usage this month' is not the most accurate term because it should relate to the current billing period and not the calendar month,
   maybe we could change that text to something more accurate? Change it in the dashboard page and also on the settings page.
5. check CV_BUILDER Limits before user wants to create new cv in the app:

- disable 'Create CV' button in the Dashboard if limit for CV_BUILDER is reached,
- when user enters cv-builder route we should check the CV_BUILDER limit at the beginning and not allow user to enter any data if the limit is reached and display appropriate info for the user.

---

## 141. Add elements of optimization to the CV Builder feature - phase 1 - built in client side cv health checks

**status: done**
**time: 29.11.2026**

Plan is included in the below file and divided in the 3 phases. For this task just implement the first phase.
@docs/cv-builder-optimization-plan.md

---

## 142. Add elements of optimization to the CV Builder feature - phase 2 - AI micro actions

**status: done**
**time: 29.11.2026-01.12.2026**

Plan is included in the below file and divided in the 3 phases. The phase one has already been implemented. For this task just implement the second phase.
@docs/cv-builder-optimization-plan.md

---

## 143. Clicking Save button in cv builder page should not navigate away from the page.

**status: done**
**time: 02.12.2026**

Currently clicking the Save button in the cv-builder page navigates to dashoard page, it should only save cv and not navigate away from the builder.

---

## 144. Change edit and rename buttons in dashbard

**status: done**
**time: 02.12.2026**

- put rename button next to cv document title
- on edit button put Edit text instead of icon

---

## 145. Indicate that CV Builder feature is in Beta state

**status: done**
**time: 18.12.2026**

- put 'BETA' badge on the CV Builder menu item
- add information in Dashboard and CB Builder that this feature is in Beta state

---

## 146. Bug - CV Builder shows health score 36/100 for new empty cv, it should show 0/100

**status: done**
**time: 18.12.2026 - 19.12.2027**

When we open CV Builder to create new cv and the form is empty, used haven't provided any data yet, the health score shows 36/100, it should show 0/100 for empty CV.

---

## 147. CV Builder health score should reflect how complete the CV is

**status: done**
**time: 19.12.2026**

The CV health score in CV Builder only counts problems (it starts at 100 and subtracts penalties), so it doesn't show how complete the CV is. A CV with only name, email and phone filled in scores 71/100 ("Good start"), even though summary, experience and skills are all missing. A missing section costs the same as a single small mistake: summary and skills missing are only warnings (-5 each), and experience missing is critical but capped at -15 per rule.

Task 146 only special-cased a completely empty CV (score 0). This task changes how partly filled CVs are scored.

- Change the scoring so that completeness affects it: multiply the current penalty-based score by the share of key sections that are filled (contact, summary, experience, skills).
  - e.g. contact filled and the other three empty: 71 × ¼ ≈ 18/100
  - the score should rise steadily as sections are filled; a complete CV with no issues still scores 100/100
  - an empty CV stays at 0/100 (task 146)
- The existing checks, issues list and severities stay as they are; only the score calculation changes
- To decide in the spec: what counts as a "filled" section (e.g. contact = name + email? experience = at least one entry with a title or bullets?) and whether sections are weighted equally
- Scores for partly filled CVs will change; band thresholds (Needs work ≤ 49, Good start ≤ 79, Strong) may need to be reviewed
- Update the unit tests in `utils/cv-health` and the CV Builder health tests

---

## 148. Allow choosing style of rewriting bullets in cv-optimization feature

- offer more styles than just achievement oriented

---

## Automatically delete accounts after 24 months of inactivity

Implement a scheduled cleanup job that checks accounts for inactivity. If account has a 24 months of inactivity it sends an email to user with information that account may be deleted and after 30 days it deletes the account.

---

## Refactoring - when deleting a cv first delete rows in the database and only the file in the R2, so that in case database delete fails we don't point to an empty file which no longer exists on the R2

Order of operations: the R2 file is deleted before the database row. If the database delete fails, the record stays but points to a file that no longer exists. Deleting the row first and the file afterwards would fail more safely, leaving at worst an unused file in storage.

---

## Refactoring - archiving deleted CV instead of removing it from database

Now we have limitations about max number of uploaded cv files on the account, for the pro account it is 10cvs stored and above user can't upload any more cv files without deleting the previous files. What could we do so that the previously run optimization are preserved and not deleted when user deletes a cv file?

Archived CV

I recommend 'archiving' a deleted CV instead of removing its row. The original file would be deleted from R2 storage, the CV would be hidden from the CV list and no longer count toward the 10-CV limit (the limit already counts only `isActive` CVs), and its parsed text and structured data would be kept. Past optimizations need that data: the optimization page loads the CV's structured data to show results. After a CV is archived, what should the user still be able to do with job applications that used it?

View + re-run (Recommended)
Past optimizations stay fully viewable and editable, and the user can still re-run or regenerate optimizations for those existing job applications. New job applications can't pick an archived CV.

Implementation plan:
@docs/cv-archive-on-delete-plan.md

---

## Implement dark / light mode

**status: todo**
**time:**

Implement dark/light mode in the app.
The plan has been saved to /docs/dark-mode-plan.md

---

## All jobs running at the same time - limit the number of jobs running at the same time

The frontend now starts everything at once. But it's not quite "all 7 run at once": the backend still limits how many actually execute.

Before (5f7729c): the page triggered each of the 7 prompts separately through mergeMap(..., 3). Each slot stayed taken until that prompt's SSE stream finished, so one user had at most 3 optimizations in flight. A new one started only when one finished.

Now (commit 17117e1, cv-optimization.ts:917): runOptimization uses merge(...) with no concurrency limit, so it sends 4 requests at once:

- 1 bulk run, which queues 4 jobs (Resume Autopsy, Keyword Gap, Summary Rewrite, Bullet Upgrade), billed as one CV optimization credit
- 3 single runs: Cover Letter, Interview Prep, LinkedIn

That puts all 7 jobs into the BullMQ queue immediately.

What still limits them: the backend worker is set to BULLMQ_CONCURRENCY=5 (optimization.processor.ts:14-16, the same value in every env file). At most 5 jobs run against OpenAI at a time and the rest wait in Redis. That limit is shared by all users on a worker, not per user. So one user now takes up to 5 slots instead of 3, and can delay other users' jobs at busy times.

Side effects:

- The browser keeps 4 SSE connections open at once instead of up to 3. That's fine under HTTP/2. Under HTTP/1.1 it uses 4 of the 6 connections allowed per origin, and retries add more.
- You can't simply put back merge(..., 3) and get the old behaviour. The bulk run is a single request that queues 4 jobs, so limiting requests no longer limits jobs.

Options if you want the old throttling back:

1. Per-user limit on the backend (recommended): BullMQ groups or a per-user rate limit. This works however the frontend triggers jobs.
2. Lower BULLMQ_CONCURRENCY: simple, but it's a global limit and slows everyone down.
3. Frontend ordering: run the bulk CV run first and start the 3 per-feature runs afterwards. That's a rough approximation and it's easy to get around through the API.

Do you want me to go ahead with one of these?

✻ Cogitated for 50s · done 3:21 PM

※ recap: You're right: since the billing-bug fix, all 7 optimization jobs are queued at once, and the backend runs up to 5 of them at a time instead of the old 3. Next, choose a fix; I recommend a per-user limit on the backend.

---

## Consider running cover letter, interview prep, linkedin separately from cv optimization instead of running all jobs at once

---

## Review AI-tailored version side-by-side with original

---

## Review the ATS Template information displayed in the dialog

- see if the information can be improved

ATS Template Information

Applicant Tracking Systems scan your CV before a recruiter ever sees it. Every OptiCV template is built to pass them cleanly:

Single-column layout — no tables or text boxes that break parsing.
Standard section headings recruiters and bots expect.
Accent color on headings only, so keyword matching stays intact.
Default gives the widest ATS compatibility.

Got it

---

## Supabase session expires too quickly

**status: todo**

**time:**

- after longer inactivity Supabase session times out and user needs to refresh the page to be logged in back. How can we avoid it? Can w make the token expiry time longer? Can we identify the issue and show button to refresh page or sth similar?
  Currently user will not know what is going on.

---

### Test different jobs with different models and compare results

**status: todo**

**time:**

Use more intelligent models for the most demanding, more important sections:

- keywords gap & bullet rewrite - chatgpt-5.1

---

### UX/UI - CV optimization page - add scorecard / compact summary of section's results

**status: todo**

**time:**

- add scorecard or short summary with section's results, below the section header, when section card is in collapsed state, to instantly show user some preview of results.

---

### UX - In-app user guide - cv-optimization page guided tour

**status: todo**
**time:**

Implement a guided tour specific to the cv-optimization page, highlighting its key areas step by step.

---

### Bug avatar in top nav header doesn't react to user email change

**status: todo**
**time:**

---

### Bug - some selected bullet rewrites are not applied to A4 cv template preview and not applied to exported CV

**status: todo**
**time:**

- some selected bullet rewrites are not applied to A4 cv template preview and not applied to exported CV, investigate the issue, it happens when missing bullets target position which is not listed on the cv, it may be included in results in 'other' property

---

### Bug - "Start Optimization Process" leaves orphan job applications, retries non-retryable errors and can get stuck loading

**status: todo**
**time:**

**Context**

`JobUpload.onSubmit()` (`apps/opticv-web/src/app/features/cv-optimization/components/job-upload/job-upload.ts`) chains two requests:

1. `createJobApplication(payload)`, which creates a `JobApplication` row
2. `extractCvData(cvDocumentId)` (`POST /cv/:id/extract`) with `retry(2)`, which returns the CV's structured data (or runs AI extraction if there is none yet)

Extraction can fail for many reasons: OpenAI timeout or error (502), R2 download failure, DOCX without `parsedText` (400), rate limiting by `AiThrottlerGuard` (429), `MANUAL_EDIT_PROTECTED` (403), or a network drop.

**Already fixed (task 117):** before the fix, the extraction error was only `console.log`-ed. `isSubmitting` was never reset, so the "Start Optimization Process" button kept spinning and stayed disabled until a page reload, and the user saw no message. The `subscribe.error` handler now sets `submitError` (server message or "Could not read your CV data. Please try again.") and resets `isSubmitting`. Covered by two tests in `job-upload.spec.ts`.

**Remaining issues**

1. **Orphan / duplicate job applications.** By the time extraction fails, request 1 has already created a `JobApplication`. Each new attempt creates another one, so the dashboard "My Optimizations" list fills up with duplicate entries that have no results.
2. **`retry(2)` retries everything, including errors that will never succeed.** 400 / 403 / 404 / 429 are retried pointlessly. A 502 retry re-runs the paid OpenAI extraction up to 3 times per click.
3. **Stuck spinner on early return.** `isSubmitting.set(true)` runs before `if (!payload) return;` (around line 157), and the early return never resets it. In practice `isSubmitDisabled()` should prevent this, but it's the same stuck-loading pattern.
4. **(minor)** Leftover `console.log` calls in `onSubmit()` (submit result, extracted data, error).

**Possible solutions**

- **Orphans (pick one):**
  - **a) Reuse the job application on retry (simplest, frontend only):** keep `this.jobApplication` after a successful request 1. If extraction then fails and the user resubmits with the same form values, skip `createJobApplication` and call only `extractCvData`. Clear `this.jobApplication` when the form values (CV, job title, company, description) change.
  - **b) Extract first, then create:** call `extractCvData` before `createJobApplication`, so a job application only exists once the CV data is available. Small reorder; extraction is idempotent (cache hit) so repeating it is cheap.
  - **c) Roll back on failure:** delete the just-created job application in the extraction error handler. More moving parts and needs an extra request; less preferred.
- **Retries:** retry only errors that can succeed on a second try (status `0` network errors and 5xx, maybe excluding 502 if we don't want to re-pay for AI), with a short backoff, for example:
  ```ts
  retry({
    count: 2,
    delay: (err, attempt) =>
      err?.status === 0 || err?.status >= 500
        ? timer(attempt * 1000)
        : throwError(() => err),
  });
  ```
- **Early return:** move `isSubmitting.set(true)` below the `if (!payload) return;` check, or reset it before returning.
- **Logging:** remove the `console.log` calls (or replace them with the app's logging approach, if any).

**Acceptance**

- A failed extraction followed by a retry does not create a second `JobApplication`.
- 4xx errors from `extractCvData` are not retried; network and 5xx errors are retried at most twice.
- `isSubmitting` is always reset on every exit path of `onSubmit()`.
- Unit tests in `job-upload.spec.ts` cover: no duplicate `createJobApplication` call on retry, no retry on 4xx, retry on 5xx, early-return path.

---

### UX - create animations or video on how to use the app

**status: todo**
**time:**

- create animations or video with the process of using the app - from upload to pasting job offer to running optimization process and then exporting cv
- put it on the homepage

---

### Add functionality to remove bullet point

---

### On the backend implement open router service so we can choose different models to run prompts.

---

### Implement logging to db/file

**status: todo**

- implement saving backend logs to database or saving logs to file with Winston?

---

### Check alternatives to to PrimeNg Text Editor

https://ngx-simple-text-editor.netlify.app/usage.html

---

### Privacy: Resumes contain PII. Encrypt at rest, allow users to delete data, and be explicit in your privacy policy that resumes aren't used to train models. This is a real concern for your users.
