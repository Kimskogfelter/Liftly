import api from "../../api/axios";

export const handleSavePost = async (
    isSaved,
    setIsSaved,
    post,
    currentUser,
    setCurrentUser,
    getSavedPosts
) => {
    try {
        let res;

        if (isSaved) {
            // unsave post
            res = await api.delete(`/posts/${post._id}/unsave`);

            // update currentUser state with unsaved post
            setCurrentUser((prev) => ({
                ...prev,
                savedPosts: (prev?.savedPosts || []).filter(
                    (id) => String(id) !== String(post._id)
                ),
            }));
        } else {
            // save post
            res = await api.post(`/posts/${post._id}/save`, {});

            // update currentUser state with saved post
            setCurrentUser((prev) => {
                const existing = prev?.savedPosts || [];
                const alreadyExists = existing.some(
                    (id) => String(id) === String(post._id)
                );

                return {
                    ...prev,
                    savedPosts: alreadyExists ? existing : [...existing, post._id],
                };
            });
        }

        setIsSaved((prev) => !prev);

        // run get saved posts get req to update UI directly
        if (getSavedPosts) {
            getSavedPosts();
        }

        return res.data;
    } catch (err) {
        throw err;
    }
};