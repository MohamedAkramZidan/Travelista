import { useState, type FormEvent } from "react";
import type { TravelDocumentsPanelProps } from "../../types/account.types";
import styles from "../AccountForms.module.css";

export function TravelDocumentsPanel({
  documents,
  savedMessage,
  onAddDocument,
  onDeleteDocument,
}: TravelDocumentsPanelProps) {
  const [documentType, setDocumentType] = useState<"Passport" | "National ID">(
    "Passport"
  );
  const [documentNumber, setDocumentNumber] = useState("");
  const [issuingCountry, setIssuingCountry] = useState("Egypt");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!documentNumber.trim() || !expiryDate) return;

    onAddDocument({
      documentType,
      documentNumber: documentNumber.trim(),
      issuingCountry,
      issueDate,
      expiryDate,
    });
    setDocumentNumber("");
    setIssueDate("");
    setExpiryDate("");
  }

  return (
    <>
      {savedMessage ? (
        <div className={styles.savedBanner} role="status">
          {savedMessage}
        </div>
      ) : null}

      <div className={styles.panel}>
        <h2>Saved travel documents</h2>
        <p className={styles.sub}>
          Store your passport or national ID for faster flight and hotel
          checkouts.
        </p>

        {documents.length === 0 ? (
          <p className={styles.sub} style={{ marginTop: "14px" }}>
            No travel documents saved yet. Add one below.
          </p>
        ) : (
          documents.map((doc) => (
            <div key={doc.id} className={styles.docCard}>
              <div>
                <strong>
                  {doc.documentType} · {doc.issuingCountry}
                </strong>
                {doc.isPrimary ? (
                  <span className={styles.pill}>Primary</span>
                ) : null}
                <p>
                  Number ending in {doc.documentNumber.slice(-4)} · Expires{" "}
                  {doc.expiryDate}
                </p>
              </div>
              <button
                type="button"
                className={styles.outlineBtn}
                onClick={() => onDeleteDocument(doc.id)}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>

      <form className={styles.panel} onSubmit={handleSubmit}>
        <h2>Add a travel document</h2>
        <p className={styles.sub}>
          Enter your document details exactly as printed.
        </p>

        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label htmlFor="doc-type">DOCUMENT TYPE</label>
            <select
              id="doc-type"
              value={documentType}
              onChange={(e) =>
                setDocumentType(e.target.value as "Passport" | "National ID")
              }
            >
              <option value="Passport">Passport</option>
              <option value="National ID">National ID</option>
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="doc-country">ISSUING COUNTRY</label>
            <select
              id="doc-country"
              value={issuingCountry}
              onChange={(e) => setIssuingCountry(e.target.value)}
            >
              <option value="Egypt">Egypt</option>
              <option value="Türkiye">Türkiye</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="doc-number">DOCUMENT NUMBER</label>
            <input
              id="doc-number"
              placeholder="e.g. A19482710"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="doc-expiry">EXPIRY DATE</label>
            <input
              id="doc-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="doc-issued">ISSUE DATE (OPTIONAL)</label>
            <input
              id="doc-issued"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.actions}>
          <span className={styles.sub}>
            Details are only used when completing a booking.
          </span>
          <button type="submit" className={styles.saveBtn}>
            Save document
          </button>
        </div>
      </form>
    </>
  );
}
