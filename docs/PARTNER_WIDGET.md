# Loveline Partner Widget

Both partners can share a note or the selected JPEG/PNG cover photo from Our Space. The iPhone widget shows the latest post from the other partner in the connected chat. The default preview only says that something new was shared. The recipient can opt in to showing the note or photo.

## Release and device verification

1. Apply `supabase/migrations/20261208003900_couple_widget.sql` and deploy the web API.
2. In the Apple Developer account, enable the App Group `group.com.jaiprakash.ghostline.widget` for both `com.jaiprakash.ghostline` and `com.jaiprakash.ghostline.PartnerWidget`.
3. Select the same Apple development team for App and PartnerWidget in Xcode. Run the App scheme on an iPhone or distribute a signed archive via TestFlight.
4. Sign in to the app, open a personal chat’s Our Space, and connect the widget. Long-press the Home Screen and add Loveline’s Partner Widget. Use a second account to share a note and photo. Check both display sizes, private and visible previews, tap-through with the app closed, and disconnect.

The widget requests a timeline refresh every 30 minutes. iOS sets the actual refresh time. A connection is limited to one chat and one active device per account. Reconnect after 30 days or to switch devices. Disconnect supersedes the existing connection for the selected chat.
