// Hämtar blockerade användar-ID:n som en Set för snabba uppslag i frontend
export const getBlockedSet = (currentUser) => {
  const blockedList = currentUser?.blockedUsers || [];
  return new Set(
    blockedList
      .map((item) => String(typeof item === "object" ? item?._id || item?.id || "" : item || ""))
      .filter(Boolean)
  );
};

// Kontrollerar om ett givet användar-ID är blockerat av den inloggade användaren
export const isUserBlocked = (userId, currentUser) => {
  if (!userId) return false;
  const blockedSet = getBlockedSet(currentUser);
  const idStr = String(typeof userId === "object" ? userId?._id || userId?.id || "" : userId);
  return blockedSet.has(idStr);
};

// Filtrerar bort inlägg skapade av blockerade användare
export const filterBlockedPosts = (posts, currentUser) => {
  if (!Array.isArray(posts)) return [];
  const blockedSet = getBlockedSet(currentUser);
  if (blockedSet.size === 0) return posts;

  return posts.filter((post) => {
    const creator = post?.createdBy;
    const creatorId = String(typeof creator === "object" ? creator?._id || creator?.id || "" : creator || "");
    return !creatorId || !blockedSet.has(creatorId);
  });
};