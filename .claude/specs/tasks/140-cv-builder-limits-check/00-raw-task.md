Task 140. Check CV_BUILDER limit before creating new cv in the app, changes in TIER_LIMITS and displayed stats

Description:

1. Change maxStoredCvs values in Basic plan to 30 and in Pro plan to 50.
2. In the dashboard in the first stats card display related to cvs stored display current number ofcvs stored / allowed number of stored cvs for current TIER that user is on.
3. In the 'Usage this month' stats card replace second value of 'n cvs of n CVs stored' with the data displaying this month usage of CV_BUILDER limit, meaning how many CVs user has build in the app during the current billing period.
4. 'Usage this month' is not the most accurate term because it should relate to the current billing period and not the calendar month,
   maybe we could change that text to something more accurate? Change it in the dashboard page and also on the settings page.
5. check CV_BUILDER Limits before user wants to create new cv in the app:

- disable 'Create CV' button in the Dashboard if limit for CV_BUILDER is reached,
- when user enters cv-builder route we should check the CV_BUILDER limit at the beginning and not allow user to enter any data if the limit is reached and display appropriate info for the user.