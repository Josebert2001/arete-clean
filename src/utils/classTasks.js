import { trackMeta } from '../data/trackMeta';
import { LINUX_LAB_MISSIONS } from '../data/linuxLabMissions';

// Everything a tutor can set as a class task: the 18 security rooms, then the
// Linux Lab. The database only stores a task's id (class_tasks.module_id), so
// this list is where an id gets its name, its page and its number of steps.
// The Linux Lab id is stored — never rename it.

export const LINUX_LAB_TASK_ID = 'linux-lab';

const security = trackMeta.security;

export const CLASS_TASKS = [
  ...security.moduleIndex.map((room) => ({
    id: room.id,
    kind: 'room',
    short: `Room ${room.number}`,
    title: `Room ${room.number}: ${room.title}`,
    pickerLabel: room.title,
    pickerTag: String(room.number).padStart(2, '0'),
    steps: room.steps,
    path: security.detailPath(room.id),
  })),
  {
    id: LINUX_LAB_TASK_ID,
    kind: 'lab',
    short: 'Linux Lab',
    title: `Linux Lab: ${LINUX_LAB_MISSIONS.length} missions`,
    pickerLabel: `Linux Lab: ${LINUX_LAB_MISSIONS.length} missions on a real Linux machine`,
    pickerTag: 'LAB',
    steps: LINUX_LAB_MISSIONS.length,
    path: '/lab/linux',
  },
];

export const classTaskById = new Map(CLASS_TASKS.map((task) => [task.id, task]));

/** A task's full name for the board and the student's list; an unknown id is shown as-is. */
export function classTaskTitle(id) {
  return classTaskById.get(id)?.title ?? id;
}
