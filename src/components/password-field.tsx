"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

type Props = {
  id: string;
  name: string;
  autoComplete: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
};

/** A password input with a show / hide button (keyboard and screen-reader friendly). */
export function PasswordField({ id, name, autoComplete, placeholder = "••••••••", invalid, describedBy, required = true }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="pw-wrap">
      <input
        className="input"
        type={shown ? "text" : "password"}
        id={id}
        name={name}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        spellCheck={false}
        autoCapitalize="none"
        style={{ width: "100%" }}
      />
      <button type="button" className="pw-toggle" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown} title={shown ? "Hide password" : "Show password"}>
        <Icon name={shown ? "eyeoff" : "eye"} />
      </button>
    </div>
  );
}
