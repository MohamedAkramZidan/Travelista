import { useEffect, useState } from "react";
import { loadPersonalProfile, savePersonalProfile } from "../services/accountService";
import type { PersonalProfile } from "../types/account.types";

const EMPTY_PROFILE: PersonalProfile = {
  fullName: "",
  email: "",
  dateOfBirth: "",
  phone: "",
  nationality: "",
  countryOfResidence: "",
  city: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
};

export function usePersonalInfo() {
  const [profile, setProfile] = useState<PersonalProfile>(EMPTY_PROFILE);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadPersonalProfile()
      .then((loaded) => {
        if (active) setProfile(loaded);
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : "Could not load your profile."
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = <K extends keyof PersonalProfile>(
    field: K,
    value: PersonalProfile[K]
  ) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
    if (savedMessage) setSavedMessage(null);
  };

  const handleSave = async () => {
    setSavedMessage(null);
    setErrorMessage(null);
    try {
      await savePersonalProfile(profile);
      setSavedMessage("Personal information saved.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not save your profile."
      );
    }
  };

  return {
    profile,
    savedMessage,
    errorMessage,
    isLoading,
    handleChange,
    handleSave,
  };
}
