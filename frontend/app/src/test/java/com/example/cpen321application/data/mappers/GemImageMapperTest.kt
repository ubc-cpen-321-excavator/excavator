package com.example.cpen321application.data.mappers

import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.dto.GemPhotoDTO
import com.example.cpen321application.data.mappers.gems.GemMapper
import com.example.cpen321application.data.mappers.gems.GemPhotoMapper
import com.google.gson.Gson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The gem image fields, from the server's JSON (parsed with Gson, as Retrofit does) to the app's models.
 */
class GemImageMapperTest {

    private val gson = Gson()
    private val gemMapper = GemMapper()

    private fun serverGemJsonWithExtraFields(extraFields: String = ""): String = """
        {
          "name": "places/abc",
          "place": { "name": "places/abc", "displayName": "Mitakihara Cafe", "latitude": 49.26, "longitude": -123.25 },
          "photoUrl": "/gem/abc/photo",
          "score": 72.5
          $extraFields
        }
    """.trimIndent()

    // Input: a gem from GET /gem/newest or GET /user/favorites, with a thumbnail link
    // Expected output: the Gem has that link as imageUrl
    @Test
    fun gemWithImageUrl() {
        val dto = gson.fromJson(serverGemJsonWithExtraFields(""", "imageUrl": "https://lh3.googleusercontent.com/p/x=w400""""), GemDTO::class.java)

        assertEquals("https://lh3.googleusercontent.com/p/x=w400", gemMapper.toDomain(dto).imageUrl)
    }

    // Input: a gem from GET /gem/newest whose place has no photo (imageUrl: null)
    // Expected output: the Gem's imageUrl is null
    @Test
    fun gemWithNullImageUrl() {
        val dto = gson.fromJson(serverGemJsonWithExtraFields(""", "imageUrl": null"""), GemDTO::class.java)

        assertNull(gemMapper.toDomain(dto).imageUrl)
    }

    // Input: a gem from GET /gem/nearby or a live update, which has photoUrl but no imageUrl field
    // Expected output: the Gem's imageUrl is null (the app gets the photo through the photo endpoint)
    @Test
    fun gemWithoutImageUrl() {
        val dto = gson.fromJson(serverGemJsonWithExtraFields(), GemDTO::class.java)

        val gem = gemMapper.toDomain(dto)
        assertNull(gem.imageUrl)
        assertEquals("places/abc", gem.placesName)
    }

    // Input: the body of GET /gem/{pk}/photo, with a link and with null
    // Expected output: the link, and null
    @Test
    fun photoEndpointBody() {
        val mapper = GemPhotoMapper()

        val withPhoto = gson.fromJson("""{ "imageUrl": "https://lh3.googleusercontent.com/p/y=w800" }""", GemPhotoDTO::class.java)
        val withoutPhoto = gson.fromJson("""{ "imageUrl": null }""", GemPhotoDTO::class.java)

        assertEquals("https://lh3.googleusercontent.com/p/y=w800", mapper.toDomain(withPhoto))
        assertNull(mapper.toDomain(withoutPhoto))
    }
}
