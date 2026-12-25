package expo.modules.noutubeview

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ServiceGroupHostTest {
  private val groups = listOf(
    "twitch-a" to listOf("twitch.tv"),
    "twitch-b" to listOf("twitch.tv"),
    "prensa" to listOf("bbc.co.uk")
  )

  @Test
  fun sameDomainGroupsKeepCurrentGroup() {
    assertEquals("twitch-b", groupIdForHost("www.twitch.tv", groups, "twitch-b"))
    assertEquals("twitch-a", groupIdForHost("id.twitch.tv", groups, "youtube"))
  }

  @Test
  fun otherGroupAndYouTubeSwitch() {
    assertEquals("prensa", groupIdForHost("www.bbc.co.uk", groups, "twitch-a"))
    assertEquals("youtube", groupIdForHost("music.youtube.com", groups, "twitch-a"))
    assertEquals("youtube", groupIdForHost("youtu.be", groups, "prensa"))
  }

  @Test
  fun foreignHostStaysInCurrentView() {
    assertNull(groupIdForHost("accounts.google.com", groups, "twitch-a"))
    assertNull(groupIdForHost("evil-twitch.tv", groups, "youtube"))
    assertNull(groupIdForHost(null, groups, "youtube"))
  }
}
