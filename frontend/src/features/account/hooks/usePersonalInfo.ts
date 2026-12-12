import { useState } from "react";
import { loadPersonalProfile, savePersonalProfile } from "../services/accountService";
import type { PersonalProfile } from "../types/account.types";

export function usePersonalInfo() {
  const [profile, setProfile] = useState<PersonalProfile>(() => loadPersonalProfile());
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const handleChange = <K extends keyof PersonalProfile>(
    field: K,
    value: PersonalProfile[K],
  ) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
    if (savedMessage) {
      setSavedMessage(null);
    }
  };

  const handleSave = () => {
    savePersonalProfile(profile);
    setSavedMessage("Personal information saved.");
  };

  return {
    profile,
    savedMessage,
    handleChange,
    handleSave,
  };
}
