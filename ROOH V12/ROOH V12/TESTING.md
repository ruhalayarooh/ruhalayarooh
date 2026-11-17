# Rooh — testing checklist after the migration

Walk through this once with `BACKEND: "supabase"`. Tick each line.
Anything that fails: `ROLLBACK.md` puts you back in under a minute.

## Getting in
- [ ] The app opens on the real house data, not an empty screen and not demo records
- [ ] Your own Administrator login works with your usual password
- [ ] A Brother's login works with their usual password
- [ ] A wrong password is refused, and after 5 wrong tries the 5-minute pause still happens
- [ ] **Continue as guest** opens the public page: seminary details, public gallery,
      programmes, chronicle, contact — and no phone numbers or private details
- [ ] Sign out, then sign in again — you are not asked to migrate anything

## The house is all there
- [ ] Directory: every member, correct role, correct batch, photographs visible
- [ ] Your hand-edited details are exactly as you left them (names, dioceses, roll numbers)
- [ ] DutyBoard: today, upcoming and past duties; the duty numbers are unchanged
- [ ] Calendar: your events, on the right dates
- [ ] Timetable: the normal week, special days, date changes, half days, class hours per batch
- [ ] Prayer, Library, Class notes, Documents: every item opens
- [ ] Gallery: albums and photographs
- [ ] Vehicles: vehicles, bookings, travel records
- [ ] Chronicle entries
- [ ] Conference: a Father's open periods, and a Brother's own appointment
- [ ] Notices, including pinned ones
- [ ] Settings: batches, batch names, dioceses, and every word you edited under Content
- [ ] Audit log

## Making changes
- [ ] Create a duty → it appears at once → refresh the page → it is still there
- [ ] Open Rooh on a **second device**, signed in as somebody else → the new duty appears
      within about 20 seconds without a refresh
- [ ] Edit a member's profile → refresh → the change stayed
- [ ] Upload a member photograph → it appears → refresh → still there → the address starts
      with your `R2_PUBLIC_URL` (right-click the picture and look), not `data:`
- [ ] Upload a PDF to Documents or Class notes → it opens
- [ ] Publish a notice, send a notification → the recipient sees it
- [ ] Send an anonymous message → the receiver sees the reference number and **not** the sender
- [ ] As Administrator, look that reference number up under Messages → the sender is shown
- [ ] Book a vehicle as a Brother → cancel it → both worked
- [ ] Book a conference appointment as a Brother → the Father sees it → another Brother sees
      the time as taken but not who took it

## Accounts
- [ ] Create a new account in the app → the Administrator gets "Account created on the server"
- [ ] Sign in as that new person with the default password → Rooh asks for a new password →
      set it → sign out → sign in with the new password
- [ ] Reset somebody's password from the Admin Console → they sign in with the default and
      are asked to choose a new one
- [ ] A Brother cannot open the Admin Console
- [ ] An Uploader can edit ordinary members but not an Administrator, Work Master or
      Vehicle Master
- [ ] Role preview as a Brother, then Exit, still works

## The database really is guarded (worth doing once)
- [ ] Sign in as a Brother, open the browser console and try to write a duty directly:
      it must be refused by Row Level Security, not by the screen

## App behaviour
- [ ] Install Rooh to the home screen (PWA) and open it from there
- [ ] Turn the connection off: the app still opens and shows what it had; a change made
      offline is sent when the connection returns
- [ ] The animations, the login screen, the logo and the wording are unchanged
- [ ] The projector Display Board still fills the screen
- [ ] The mini-games still open

## Server side
- [ ] Admin Console → Backend → **Check the server settings**: every line *ready*
- [ ] Admin Console → Backend → **Verify**: every collection *ok*, files-as-data-URLs is 0
- [ ] Factory Reset refuses to run
- [ ] If e-mail is on: **Send myself a test e-mail** arrives, and a notification marked for
      e-mail reaches a member who has a real address
