import React from "react";
import { View, StyleSheet } from "react-native";

import MockTestCard from "./MockTestCard";
import spacing from "../styles/spacing";

const PostCard = ({ post }) => {
  const { type } = post;

  // Render only the MockTestCard
  if (type === "mocktest") {
    return (
      <View style={styles.wrapper}>
        <MockTestCard data={post} />
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  wrapper: {
    // Only list spacing here — no background/radius/shadow.
    // MockTestCard already owns all of its own card chrome,
    // so PostCard should never re-style the card itself.
    marginBottom: spacing.md,
  },
});

export default React.memo(PostCard);