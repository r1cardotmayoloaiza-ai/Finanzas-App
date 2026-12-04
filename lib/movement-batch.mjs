export async function saveMovementBatch(items, post, onSaved) {
  for (const item of items) {
    if (item.saved) continue;
    const result = await post(item);
    if (result.error) throw new Error('movement_not_saved');
    item.saved = true;
    onSaved(items.filter(entry => entry.saved).length);
  }
}
