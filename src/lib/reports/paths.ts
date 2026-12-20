// Storage layout: <center_id>/<student_id>/<report_id>.pdf
// The database checks the same shape (a CHECK on reports.storage_path and the storage
// policies), so a file can never land in, or be read from, another center's folder.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export function reportPath(centerId: string, studentId: string, reportId: string): string {
  for (const [name, value] of Object.entries({ centerId, studentId, reportId })) {
    if (!isUuid(value)) throw new Error(`${name} must be a UUID`);
  }
  return `${centerId}/${studentId}/${reportId}.pdf`.toLowerCase();
}

/** Signed download links live for one minute: long enough to start a download, too short to share. */
export const SIGNED_URL_SECONDS = 60;
