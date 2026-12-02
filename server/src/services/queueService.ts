/**
 * Loop queue: one queue per (band, song), with ordered items.
 */
import type { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../lib/httpError.js';
import type { QueueItemInput, UpdateQueueItemBody } from '../validators/schemas.js';

/** Gets (or lazily creates) the queue with ordered items. */
export async function getQueue(bandId: string, songId: string) {
  return prisma.loopQueue.upsert({
    where: { bandId_songId: { bandId, songId } },
    create: { bandId, songId },
    update: {},
    include: { items: { orderBy: { order: 'asc' } } },
  });
}

const checkRange = (s: number, e: number, barCount: number) => {
  if (e < s) throw badRequest('End bar must be on or after start bar');
  if (e > barCount) throw badRequest(`Bars must be within 1–${barCount}`);
};

/** Appends an item to the end of the queue. */
export async function addItem(bandId: string, songId: string, barCount: number, input: z.infer<typeof QueueItemInput>) {
  checkRange(input.startBar, input.endBar, barCount);
  const q = await getQueue(bandId, songId);
  const order = q.items.length ? Math.max(...q.items.map((i) => i.order)) + 1 : 0;
  return prisma.loopQueueItem.create({ data: { queueId: q.id, ...input, order } });
}

async function ownItem(bandId: string, songId: string, id: string) {
  const q = await getQueue(bandId, songId);
  const item = q.items.find((i) => i.id === id);
  if (!item) throw notFound('Queue item');
  return item;
}

/** Updates tempo / repetitions / range of an item. */
export async function updateItem(bandId: string, songId: string, barCount: number, id: string, patch: z.infer<typeof UpdateQueueItemBody>) {
  const item = await ownItem(bandId, songId, id);
  checkRange(patch.startBar ?? item.startBar, patch.endBar ?? item.endBar, barCount);
  return prisma.loopQueueItem.update({ where: { id }, data: patch });
}

/** Removes one item. */
export async function deleteItem(bandId: string, songId: string, id: string) {
  await ownItem(bandId, songId, id);
  await prisma.loopQueueItem.delete({ where: { id } });
}

/** Reorders items to match `ids` (must contain exactly the queue's items). */
export async function reorder(bandId: string, songId: string, ids: string[]) {
  const q = await getQueue(bandId, songId);
  const current = new Set(q.items.map((i) => i.id));
  if (ids.length !== current.size || ids.some((id) => !current.has(id))) {
    throw badRequest('Reorder must list every queue item exactly once');
  }
  await prisma.$transaction(ids.map((id, order) => prisma.loopQueueItem.update({ where: { id }, data: { order } })));
  return getQueue(bandId, songId);
}

/** Empties the queue. */
export async function clearQueue(bandId: string, songId: string) {
  const q = await getQueue(bandId, songId);
  await prisma.loopQueueItem.deleteMany({ where: { queueId: q.id } });
}
