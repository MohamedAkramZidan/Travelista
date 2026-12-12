import { useState } from "react";
import { loadTravelDocuments, saveTravelDocuments } from "../services/accountService";
import type { TravelDocument } from "../types/account.types";

export function useTravelDocuments() {
  const [documents, setDocuments] = useState<TravelDocument[]>(() => loadTravelDocuments());
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const handleAddDocument = (doc: Omit<TravelDocument, "id" | "isPrimary">) => {
    const newDoc: TravelDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      isPrimary: documents.length === 0,
    };
    const nextDocs = [newDoc, ...documents];
    setDocuments(nextDocs);
    saveTravelDocuments(nextDocs);
    setSavedMessage("Travel document added.");
  };

  const handleDeleteDocument = (id: string) => {
    const nextDocs = documents.filter((doc) => doc.id !== id);
    setDocuments(nextDocs);
    saveTravelDocuments(nextDocs);
    setSavedMessage("Travel document removed.");
  };

  return {
    documents,
    savedMessage,
    handleAddDocument,
    handleDeleteDocument,
  };
}
