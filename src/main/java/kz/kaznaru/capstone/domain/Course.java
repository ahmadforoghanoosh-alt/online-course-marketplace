package kz.kaznaru.capstone.domain;

import java.util.List;

/**
 * A course that students can buy. Build it with Course.builder() (Builder pattern, ADR-0008).
 * Category and level help students find a course (catalogue filters, ADR-0013).
 */
public record Course(long id, String title, String instructor, String description, double price,
                     String category, String level) {
    /** The levels a course can have, from easy to hard. */
    public static final List<String> LEVELS = List.of("Beginner", "Intermediate", "Advanced");
    public static final String DEFAULT_CATEGORY = "General";

    public Course {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("title must not be blank");
        }
        if (!(price > 0) || Double.isInfinite(price)) {
            throw new IllegalArgumentException("price must be a number greater than 0");
        }
        category = category == null || category.isBlank() ? DEFAULT_CATEGORY : category.trim();
        level = level == null || level.isBlank() ? LEVELS.get(0) : level.trim();
        if (!LEVELS.contains(level)) {
            throw new IllegalArgumentException("level must be one of " + LEVELS);
        }
    }

    /** A course without category and level gets the defaults ("General", "Beginner"). */
    public Course(long id, String title, String instructor, String description, double price) {
        this(id, title, instructor, description, price, null, null);
    }

    public static Builder builder() {
        return new Builder();
    }

    /**
     * Builder: every value has a name, so "title" and "instructor" (both Strings) can not be swapped by mistake,
     * and the optional parts have safe defaults.
     */
    public static final class Builder {
        private long id;
        private String title;
        private String instructor = "Unknown instructor";
        private String description = "";
        private Double price;
        private String category;
        private String level;

        private Builder() {
        }

        public Builder id(long id) {
            this.id = id;
            return this;
        }

        public Builder title(String title) {
            this.title = title;
            return this;
        }

        public Builder instructor(String instructor) {
            if (instructor != null && !instructor.isBlank()) {
                this.instructor = instructor;
            }
            return this;
        }

        public Builder description(String description) {
            this.description = description == null ? "" : description;
            return this;
        }

        public Builder price(double price) {
            this.price = price;
            return this;
        }

        /** Optional; blank means "General". */
        public Builder category(String category) {
            this.category = category;
            return this;
        }

        /** Optional; blank means "Beginner". Must be Beginner, Intermediate or Advanced. */
        public Builder level(String level) {
            this.level = level;
            return this;
        }

        /** Checks the required parts and creates the course. */
        public Course build() {
            if (price == null) {
                throw new IllegalArgumentException("price is required");
            }
            return new Course(id, title, instructor, description, price, category, level);
        }
    }
}
