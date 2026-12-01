package kz.kaznaru.capstone.ui;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * A file of the website (HTML, CSS, JavaScript, the SVG logo or a photo in img/) from src/main/resources/web
 * (ADR-0011, ADR-0013). Only simple file names are allowed, so a path like "/../pom.xml" can never read other files.
 */
public record WebFile(String contentType, byte[] bytes) {
    private static final Pattern SAFE_NAME = Pattern.compile("(img/)?[a-z0-9-]+\\.(html|css|js|svg|jpg|png|webp)");
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html; charset=utf-8",
            "css", "text/css; charset=utf-8",
            "js", "text/javascript; charset=utf-8",
            "svg", "image/svg+xml",
            "jpg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp");

    /** "/" gives index.html; "/app.js" gives app.js; anything else (for example "/courses") is not a web file. */
    public static Optional<WebFile> find(String path) {
        String name = path == null || path.equals("/") ? "index.html" : path.substring(1);
        if (!SAFE_NAME.matcher(name).matches()) {
            return Optional.empty();
        }
        try (InputStream in = WebFile.class.getResourceAsStream("/web/" + name)) {
            if (in == null) {
                return Optional.empty();
            }
            return Optional.of(new WebFile(typeOf(name), in.readAllBytes()));
        } catch (IOException e) {
            return Optional.empty();
        }
    }

    /** The content type for a file name, by its extension. */
    static String typeOf(String name) {
        return TYPES.get(name.substring(name.lastIndexOf('.') + 1));
    }
}
