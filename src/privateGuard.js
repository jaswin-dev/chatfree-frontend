const unlockedPrivateSet = new Set();

export function dedupePrivateList(list = []) {
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const id = String(
      typeof item === "object" && item !== null ? item._id || item.id || "" : item
    );
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(item);
  }
  return result;
}

export function extractOtherUserId(chatOrContact, currentUserId) {
  if (!chatOrContact) return "";
  if (Array.isArray(chatOrContact.participants)) {
    const other = chatOrContact.participants.find(
      (p) => String(p?._id || p?.id || p) !== String(currentUserId)
    );
    return other ? String(other?._id || other?.id || other) : "";
  }
  return String(chatOrContact._id || chatOrContact.id || chatOrContact);
}

export function unlockPrivateContact(contactId) {
  if (contactId) unlockedPrivateSet.add(String(contactId));
}

export function lockAllPrivateContacts() {
  unlockedPrivateSet.clear();
}

export function guardPrivateChatOpen({
  target,
  currentUserId,
  privateIds = [],
  onRequirePassword,
  onAllowOpen,
}) {
  const targetId = extractOtherUserId(target, currentUserId);
  const privateSet = new Set(
    privateIds.map((x) => String(typeof x === "object" && x !== null ? x._id || x.id : x))
  );

  if (targetId && privateSet.has(targetId) && !unlockedPrivateSet.has(targetId)) {
    onRequirePassword(target, targetId, () => {
      unlockedPrivateSet.add(targetId);
      onAllowOpen(target);
    });
    return false;
  }

  onAllowOpen(target);
  return true;
}