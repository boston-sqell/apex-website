"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function ContactForm() {
  const [note, setNote] = useState<{ msg: string; ok: boolean } | null>(null);
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();
    const honeypot = String(data.get("company_url") || "");

    if (honeypot) {
      setNote({ msg: "Message sent.", ok: true }); // silently drop bots
      return;
    }

    const bad = {
      name: !name,
      email: !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),
      message: message.length < 5,
    };
    setInvalid(bad);
    if (bad.name || bad.email || bad.message) {
      setNote({ msg: "Please check the highlighted fields.", ok: false });
      return;
    }
    setNote({
      msg: "Thanks — this is a scaffold demo, so nothing was transmitted. Wire to POST /api/contact for production.",
      ok: true,
    });
    form.reset();
    setInvalid({});
  };

  return (
    <form className="contact-form reveal" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="cf-name">Name</label>
        <Input id="cf-name" name="name" type="text" autoComplete="name" aria-invalid={invalid.name || undefined} />
      </div>
      <div className="field">
        <label htmlFor="cf-email">Work email</label>
        <Input id="cf-email" name="email" type="email" autoComplete="email" aria-invalid={invalid.email || undefined} />
      </div>
      <div className="field">
        <label htmlFor="cf-msg">How can we help?</label>
        <Textarea id="cf-msg" name="message" rows={4} aria-invalid={invalid.message || undefined} />
      </div>
      <div className="hp" aria-hidden="true">
        <label>
          Leave blank
          <input tabIndex={-1} autoComplete="off" name="company_url" />
        </label>
      </div>
      <Button type="submit" size="lg">
        Send message
      </Button>
      {note && (
        <p className={`form-note ${note.ok ? "ok" : "err"}`} role="status">
          {note.msg}
        </p>
      )}
    </form>
  );
}
