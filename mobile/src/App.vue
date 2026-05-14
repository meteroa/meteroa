<script>
export default {
  onLaunch() {
    console.log("FamilyHub mobile app launched");
    // Check login state
    const token = uni.getStorageSync("familyhub_token");
    if (!token) {
      uni.reLaunch({ url: "/pages/login/index" });
    }
  },
};
</script>

<style lang="scss">
@import "./uni.scss";

page {
  background: var(--fh-bg-page);
  color: var(--fh-text-primary);
  font-family: "PingFang SC", "Helvetica Neue", Arial, sans-serif;
}
</style>
