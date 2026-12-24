import JSZip from 'jszip';
import {ALL_WORKBENCH_FILES, WORKBENCH_ROOT_NAME} from '../data/workbenchIndex';
import {ExportSchemaId} from '../types/workbench';

/**
 * Generates and downloads a real FreeCAD-ready .zip archive containing
 * the OpenStudioBEM/ workbench directory structure.
 */
export async function downloadWorkbenchZip(activeSchema: ExportSchemaId): Promise<number> {
  const zip = new JSZip();
  const root = zip.folder(WORKBENCH_ROOT_NAME);
  if (!root) {
    throw new Error('Could not initialize ZIP root directory.');
  }

  for (const file of ALL_WORKBENCH_FILES) {
    root.file(file.path, file.content);
  }

  root.file(
    'DEFAULT_SCHEMA.txt',
    `Preferred export schema selected in Workbench Studio: ${activeSchema}\n`,
  );

  const blob = await zip.generateAsync({type: 'blob'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${WORKBENCH_ROOT_NAME}-workbench-${activeSchema}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return ALL_WORKBENCH_FILES.length + 1;
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], {type: `${mimeType};charset=utf-8`});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
