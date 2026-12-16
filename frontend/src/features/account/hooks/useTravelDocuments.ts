import { useEffect, useState } from "react";
import {
  addTravelDocument,
  deleteTravelDocument,
  loadTravelDocuments,
} from "../services/accountService";
import type { TravelDocument } from "../types/account.types";

export function useTravelDocuments() {
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  async function refresh() {
    const loaded = await loadTravelDocuments();
    setDocuments(loaded);
  }

  useEffect(() => {
    let active = true;
    loadTravelDocuments()
      .then((loaded) => {
        if (active) setDocuments(loaded);
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : "Could not load your documents."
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

  const handleAddDocument = async (
    doc: Omit<TravelDocument, "id" | "isPrimary">
  ) => {
    setErrorMessage(null);
    setSavedMessage(null);
    try {
      await addTravelDocument(doc);
      await refresh();
      setSavedMessage("Travel document added.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not add the document."
      );
    }
  };

  const handleDeleteDocument = async (id: string) => {
    setErrorMessage(null);
    setSavedMessage(null);
    try {
      await deleteTravelDocument(id);
      await refresh();
      setSavedMessage("Travel document removed.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not remove the document."
      );
    }
  };

  return {
    documents,
    savedMessage,
    errorMessage,
    isLoading,
    handleAddDocument,
    handleDeleteDocument,
  };
}
