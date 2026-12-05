import { Cpu } from 'lucide-react';
import { IOT_ITEMS, IOT_FINDING_ITEM } from '../../data/securebuild/iotChecks';
import ChecklistPage from '../../components/securebuild/ChecklistPage';

const COPY = {
  eyebrow: 'IoT devices · firmware',
  title: 'IoT device checks',
  intro: (project, total) => `${total} checks for a connected device, from the ETSI EN 303 645 consumer IoT baseline and the OWASP IoT Top 10: default passwords, secrets in firmware, encrypted connections, safe updates, flash protection, debug ports, local access, device identity and support. Answer for ${project.name}; the code checks have wrong and right firmware for Arduino (ESP32), ESP-IDF and MicroPython. Answers save as you go.`,
  noScan: 'Upload a .zip of your firmware source (Arduino sketch, PlatformIO, ESP-IDF or MicroPython — not the .bin image) on the project page, and the scan will check it too.',
  clean: 'Your latest code scan found no firmware problems in the source it was given. Hardware settings (debug ports, eFuses) and your cloud configuration are not in the source, so your answers still matter.',
  footnote: 'Only firmware source is read; nothing is flashed, run or connected to. Check your chip vendor’s security guide before turning on flash encryption or secure boot: some settings cannot be undone.',
  Icon: Cpu,
};

// /securebuild/projects/:id/iot — the IoT device checklist.
export default function SecureBuildIot() {
  return <ChecklistPage checklist="iot" checkType="iot" items={IOT_ITEMS} findingItem={IOT_FINDING_ITEM} idPrefix="sb-iot" copy={COPY} />;
}
