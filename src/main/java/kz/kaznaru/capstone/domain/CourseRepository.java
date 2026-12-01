package kz.kaznaru.capstone.domain;

import java.util.List;
import java.util.Optional;

/** Port owned by the domain; implemented in infra (Repository pattern, Lecture 14). */
public interface CourseRepository {
    Course add(String title, String instructor, String description, double price, String category, String level);

    /** A course with the default category and level. */
    default Course add(String title, String instructor, String description, double price) {
        return add(title, instructor, description, price, null, null);
    }

    Optional<Course> findById(long id);

    List<Course> findAll();

    /** Changes a course; empty if there is no course with this id. */
    Optional<Course> update(long id, String title, String instructor, String description, double price,
                            String category, String level);

    /** Changes a course and keeps its category and level. */
    default Optional<Course> update(long id, String title, String instructor, String description, double price) {
        return findById(id).flatMap(old ->
                update(id, title, instructor, description, price, old.category(), old.level()));
    }

    /** Removes a course; false if there is no course with this id. */
    boolean delete(long id);
}
