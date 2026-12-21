# Manage Your Organization

By default, the first user who logs in to the XTM Hub becomes the **Organization Administrator**.

This user is automatically granted the **ADMINISTRATE ORGANIZATION** capability, which provides full access to all
organization features and permissions.

## Manage Team Members

Every member of an organization can see its users on the **My team** page. Members with the
**ADMINISTRATE ORGANIZATION** or **MANAGE ACCESS** capability can also manage users, their access rights, and their
membership within the organization.

### Access the My Team Page

1. Open the main menu.
2. Click **My team**.
3. View the list of all users in your organization and their roles: the **Roles** column shows their capabilities,
   or **Member** if they have none.

Other members see this list read-only. The **My team** page is not available in a [personal space](#personal-space).

![My team page illustration](../assets/images/users-page.png)

### Invitation Status

Members who manage the team also see an **Invitation status** for invited users who have not created their Filigran
account yet:

- **Pending**: the invitation has been sent and the user has not set their password yet.
- **Expired**: the user did not activate their account within 5 days. Click **Re-send Invite** to send a new invitation.

## Manage User Capabilities

Administrators can update capabilities for any team member. They cannot update their own capabilities.

### To Modify a User’s Capabilities

1. Go to the **My team** page.
2. Select the user you want to edit.
3. Review the list of available capabilities.
4. Enable or disable the required capabilities.
5. Click **Validate** to save your changes.

![Capabilities illustration](../assets/images/update-user-capabilities.png)

### Available Capabilities

- **ADMINISTRATE ORGANIZATION**  
  Grants full access to all organization capabilities and settings.

- **MANAGE ACCESS**  
  Allows the user to manage the members of the organization in **My team**.

- **MANAGE PLATFORM REGISTRATION**  
  Allows the user to connect and disconnect products. Allows the user to see metrics of the connected product.

- **MANAGE SUBSCRIPTION**  
  Allows the user to manage and subscribe the organization to services.

> ⚠️ Users with the **ADMINISTRATE ORGANIZATION** capability automatically have access to all other capabilities.

## Remove Team Members from the Organization

The Organization Administrator can remove a user from the organization.

### To Remove a User

1. Go to the **My team** page.
2. Select the user you want to remove.
3. Scroll to the bottom of the user details panel.
4. Click the red **Remove** button.

The user will still have access to the XTM Hub but will no longer belong to this organization.  
They may still have access to their personal space or other organizations.

![Remove user illustration](../assets/images/remove-user.png)

## Approve New Team Members

When a new user logs in to the XTM Hub and their email domain matches the administrator’s domain, they are marked as a
**Pending User**.

The Organization Administrator must approve their request before they can join the organization.

![See notifications illustration](../assets/images/see-notifications.png)

### To Approve a User

1. Click on the notification bell in the navigation bar.
2. Go to the **My team** page.
3. Open the **Users Requests** tab.
4. Review and approve pending requests.

You can click user by user if you're not sure, but don't hesitate to click them all!

Every Monday at 9:00 AM (Europe/Paris), a summary email is sent to Organization Administrators (users with the
**ADMINISTRATE ORGANIZATION** capability) when there is at least one pending user request.

This digest lists all users who are still pending at the time of sending. If requests remain pending, they continue to
appear in the Monday digest until approved or denied.

![Pending user digest email illustration](../assets/images/pending-user-digest-email.png)

From this email, you can use **Approve** or **Deny** action links for each pending user:

1. Click **Approve** or **Deny** in the email.
2. You are redirected to XTM Hub (you may need to log in first).
3. Confirm the action in the modal.
4. Continue reviewing the remaining requests in **My team** > **Users Requests**.

![Approve user illustration](../assets/images/approve-user.png)

# Personal Space

The **Personal Space** is a special type of organization designed for individual use.

- You are the only member.
- You cannot invite other users.
- You cannot start a product trial from this space.

However, it is fully configurable and intended to give you flexibility for personal use.

To go on this personal space, click on your organization top left and select the one you want to work on.
![Personal space illustration](../assets/images/switch-to-personal-space.png)

If you need to move your personal space's subscriptions to a different account,
see [Transfer Your Personal Space](transfer-personal-space.md).
