# Welcome to your Lovable project

## Application Flow and Features

### Host User Capabilities
A user with the role of a host can:
- Create and manage events.
- View and edit event details.
- Approve or reject attendee reviews.
- Monitor event statistics and feedback.
- Export RSVP lists.
- Check-in by codes from the tickets, undo last check in

### Attendee User Capabilities
A user with the role of an attendee can:
- Browse and view event details.
- RSVP to events.
- Leave rating, reviews and feedback for past events.
- Access tickets for events they are attending.
- View their personal event history.

### Event Visibility
- The main page displays only public events.
- Some events are accessible only via a direct link and can only be viewed by attendees who have RSVP'd and the event organizers.

### Main Flows: Usage Guide

1. **Publish**: Hosts create and publish events, specifying details such as date, time, location, seats count, optional image and visibility (public or private).
2. **RSVP**: Attendees can RSVP to public events directly from the main page or to private events via a direct link.
3. **Ticket**: Upon successful RSVP, attendees receive a ticket that can be accessed in their personal event history. Events can be added to the calendar (a download calendar file is available)
4. **Check-in**: On the day of the event, attendees present their tickets for check-in, which is managed by the host. Hosts can also undo the last check-in.

### Example Report for Hosts

An example RSVP report for hosts can be found [here](temp/Summer_Garden_Brunch_rsvps.csv). This report includes details such as attendee names, emails, RSVP statuses (going/queued), and check-in times.


### Example existing users/tickets
tatsiana.pasiuk@ventionteams.com/admin1
a host with one past and one future event

user2@test.com/admin1
a user who attended the past event and left feedback

user3@test.com/admin1
a user who attended the past event and didn't left comments yet

host2@email.com/admin1
a user (host) who hosts non-public event and also attends an event




