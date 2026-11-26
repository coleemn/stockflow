import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import "./Settings.css";

export default function Settings({ businessId, session, role, darkMode, onToggleTheme }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(session?.user?.email || "");
  const [businessName, setBusinessName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [teamMembers, setTeamMembers] = useState([]);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState("");
  const [teamMessage, setTeamMessage] = useState("");

  useEffect(() => {
    async function loadSettings() {
      setLoading(true);
      setError("");

      const [profileResult, businessResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", session.user.id)
          .maybeSingle(),
        supabase
          .from("businesses")
          .select("name")
          .eq("id", businessId)
          .single(),
      ]);

      if (profileResult.error || businessResult.error) {
        setError(
          profileResult.error?.message ||
          businessResult.error?.message ||
          "Could not load settings."
        );
      } else {
        setFullName(profileResult.data?.full_name || "");
        setBusinessName(businessResult.data?.name || "");
      }

      setLoading(false);
    }

    loadSettings();
  }, [businessId, session.user.id]);

  async function loadTeam() {
    setTeamLoading(true);
    setTeamError("");

    const [staffResult, invitationResult] = await Promise.all([
      supabase.rpc("get_business_staff", {
        p_business_id: businessId,
      }),
      supabase.rpc("get_staff_invitations", {
        p_business_id: businessId,
      }),
    ]);

    if (staffResult.error || invitationResult.error) {
      setTeamError(
        staffResult.error?.message ||
        invitationResult.error?.message ||
        "Could not load team information."
      );
    } else {
      setTeamMembers(staffResult.data || []);
      setPendingInvitations(invitationResult.data || []);
    }

    setTeamLoading(false);
  }

  useEffect(() => {
    if (role === "owner") {
      loadTeam();
    }
  }, [businessId, role]);

  async function sendInvitation(e) {
    e.preventDefault();
    setSaving("invite");
    setTeamError("");
    setTeamMessage("");
    setInviteLink("");

    const { data, error } = await supabase.rpc(
      "create_staff_invitation_with_token",
      {
        p_business_id: businessId,
        p_email: inviteEmail.trim().toLowerCase(),
      }
    );

    if (error) {
      setTeamError(error.message);
    } else {
      const invitation = Array.isArray(data) ? data[0] : data;

      if (!invitation?.invitation_token) {
        setTeamError("The invitation was created, but no invitation token was returned.");
      } else {
        const url = new URL(window.location.origin + window.location.pathname);
        url.searchParams.set("invite", invitation.invitation_token);

        setInviteLink(url.toString());
        setInviteEmail("");
        setTeamMessage("Invitation created. Copy the link and send it to the employee.");
        await loadTeam();
      }
    }

    setSaving("");
  }

  async function cancelInvitation(invitationId) {
    setTeamError("");
    setTeamMessage("");

    const confirmed = window.confirm("Cancel this staff invitation?");
    if (!confirmed) return;

    const { data, error } = await supabase.rpc("cancel_staff_invitation", {
      p_invitation_id: invitationId,
      p_business_id: businessId,
    });

    if (error) {
      setTeamError(error.message);
    } else if (data) {
      setTeamMessage("Invitation cancelled.");
      await loadTeam();
    } else {
      setTeamError("The invitation could not be cancelled.");
    }
  }
  async function saveAccount(e) {
    e.preventDefault();
    setSaving("account");
    setMessage("");
    setError("");

    const { error: profileError } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim() })
      .eq("id", session.user.id);

    if (profileError) {
      setError(profileError.message);
    } else {
      const { error: metadataError } = await supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      });

      if (metadataError) {
        setError(metadataError.message);
      } else {
        setMessage("Your account details have been updated.");
      }
    }

    setSaving("");
  }

  async function saveBusiness(e) {
    e.preventDefault();
    setSaving("business");
    setMessage("");
    setError("");

    const { error } = await supabase.rpc("update_business_name", {
      p_business_id: businessId,
      p_name: businessName.trim(),
    });

    if (error) {
      setError(error.message);
    } else {
      setMessage("Your business profile has been updated.");
    }

    setSaving("");
  }

  async function updateEmail(e) {
    e.preventDefault();
    setSaving("email");
    setMessage("");
    setError("");

    const { error } = await supabase.auth.updateUser({
      email: email.trim(),
    });

    if (error) {
      setError(error.message);
    } else {
      setMessage(
        "Email update requested. Check your inboxes for confirmation links."
      );
    }

    setSaving("");
  }

  async function changePassword(e) {
    e.preventDefault();
    setSaving("password");
    setMessage("");
    setError("");

    if (newPassword.length < 8) {
      setError("Your new password must contain at least 8 characters.");
      setSaving("");
      return;
    }

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: session.user.email,
      password: currentPassword,
    });

    if (verifyError) {
      setError("Your current password is incorrect.");
      setSaving("");
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      setError(updateError.message);
    } else {
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Your password has been changed successfully.");
    }

    setSaving("");
  }

  if (loading) {
    return <main className="main-content">Loading settings...</main>;
  }

  return (
    <main className="main-content settings-page">
      <div className="settings-header">
        <div>
          <h2>Settings</h2>
          <p>Manage your account, business profile and security.</p>
        </div>
        <div className="settings-header-icon">?</div>
      </div>

      {message && <div className="settings-message">{message}</div>}
      {error && <div className="settings-error">{error}</div>}

      <section className="settings-card appearance-card">
        <div className="settings-card-heading">
          <div className="settings-icon">{darkMode ? "☾" : "☀"}</div>
          <div>
            <h3>Appearance</h3>
            <p>Choose the look and feel of StockFlow.</p>
          </div>
        </div>

        <div className="theme-setting">
          <div>
            <strong>{darkMode ? "Dark mode" : "Light mode"}</strong>
            <p>{darkMode ? "A darker interface for comfortable viewing." : "The classic bright StockFlow interface."}</p>
          </div>

          <button
            type="button"
            className={`theme-toggle ${darkMode ? "enabled" : ""}`}
            onClick={onToggleTheme}
            role="switch"
            aria-checked={darkMode}
            aria-label="Toggle dark mode"
          >
            <span />
          </button>
        </div>
      </section>
      <section className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon">?</div>
          <div>
            <h3>Personal information</h3>
            <p>Update the name associated with your account.</p>
          </div>
        </div>

        <form onSubmit={saveAccount} className="settings-form">
          <label htmlFor="settings-name">Full name</label>
          <input
            id="settings-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <button className="settings-save" disabled={saving === "account"}>
            {saving === "account" ? "Saving..." : "Save changes"}
          </button>
        </form>
      </section>

{role === "owner" && (
      <section className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon">?</div>
          <div>
            <h3>Business profile</h3>
            <p>Manage the business name displayed in StockFlow.</p>
          </div>
        </div>

        <form onSubmit={saveBusiness} className="settings-form">
          <label htmlFor="settings-business">Business name</label>
          <input
            id="settings-business"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            required
          />
          <button className="settings-save" disabled={saving === "business"}>
            {saving === "business" ? "Saving..." : "Update business"}
          </button>
        </form>
      </section>
)}

      <section className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon">@</div>
          <div>
            <h3>Email address</h3>
            <p>Changing your email may require confirmation.</p>
          </div>
        </div>

        <form onSubmit={updateEmail} className="settings-form">
          <label htmlFor="settings-email">Email address</label>
          <input
            id="settings-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button
            className="settings-save"
            disabled={saving === "email" || email === session.user.email}
          >
            {saving === "email" ? "Updating..." : "Update email"}
          </button>
        </form>
      </section>

      {role === "owner" && (
        <section className="settings-card">
          <div className="settings-card-heading">
            <div className="settings-icon">+</div>
            <div>
              <h3>Team management</h3>
              <p>Invite employees and manage access to your business.</p>
            </div>
          </div>

          {teamError && <div className="settings-error">{teamError}</div>}
          {teamMessage && <div className="settings-message">{teamMessage}</div>}

          <form onSubmit={sendInvitation} className="settings-form">
            <label htmlFor="staff-invite-email">Employee email address</label>
            <input
              id="staff-invite-email"
              type="email"
              placeholder="employee@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
            <p className="team-role-note">Role: Staff</p>
            <button className="settings-save" disabled={saving === "invite"}>
              {saving === "invite" ? "Creating invitation..." : "Create invitation"}
            </button>
          </form>

          {inviteLink && (
            <div className="team-invite-link">
              <label htmlFor="staff-invite-link">Invitation link</label>
              <input
                id="staff-invite-link"
                value={inviteLink}
                readOnly
              />
              <button
                type="button"
                className="settings-save"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteLink);
                    setTeamMessage("Invitation link copied. Send it to the employee.");
                  } catch {
                    setTeamError("Could not copy automatically. Select and copy the link manually.");
                  }
                }}
              >
                Copy invitation link
              </button>
            </div>
          )}

          <div className="team-list">
            <h4>Current team</h4>
            {teamLoading ? (
              <p>Loading team...</p>
            ) : teamMembers.length === 0 ? (
              <p>No team members found.</p>
            ) : (
              teamMembers.map((member) => (
                <div className="team-row" key={member.user_id}>
                  <div>
                    <strong>{member.full_name || member.email || "Unnamed user"}</strong>
                    <p>{member.email}</p>
                  </div>
                  <span className="team-role">{member.role}</span>
                </div>
              ))
            )}
          </div>

          <div className="team-list">
            <h4>Pending invitations</h4>
            {pendingInvitations.length === 0 ? (
              <p>No pending invitations.</p>
            ) : (
              pendingInvitations.map((invitation) => (
                <div className="team-row" key={invitation.id}>
                  <div>
                    <strong>{invitation.email}</strong>
                    <p>Expires: {new Date(invitation.expires_at).toLocaleDateString()}</p>
                  </div>
                  <button
                    type="button"
                    className="team-cancel"
                    onClick={() => cancelInvitation(invitation.id)}
                  >
                    Cancel
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}
      <section className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-icon">?</div>
          <div>
            <h3>Change password</h3>
            <p>Verify your current password before choosing a new one.</p>
          </div>
        </div>

        <form onSubmit={changePassword} className="settings-form">
          <label htmlFor="current-password">Current password</label>
          <input
            id="current-password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />

          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />

          <button
            className="settings-save"
            disabled={saving === "password"}
          >
            {saving === "password" ? "Updating..." : "Change password"}
          </button>
        </form>
      </section>
    </main>
  );
}


