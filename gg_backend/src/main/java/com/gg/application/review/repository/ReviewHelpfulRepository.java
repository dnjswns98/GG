package com.gg.application.review.repository;

import com.gg.application.review.entity.ReviewHelpful;
import com.gg.application.review.entity.ReviewHelpfulId;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Set;

public interface ReviewHelpfulRepository extends JpaRepository<ReviewHelpful, ReviewHelpfulId>, ReviewHelpfulRepositoryCustom {

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            INSERT INTO review_helpfuls (review_id, user_id)
            values(:reviewId, :userId)
            ON CONFLICT DO NOTHING
            """, nativeQuery = true)
    int insertIfAbsent(Integer reviewId, Integer userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from ReviewHelpful rh where rh.review.id = :reviewId")
    void deleteAllByReviewId(Integer reviewId);

    @Query("""
        select rh.review.id
        from ReviewHelpful rh
        where rh.user.userId = :userId
          and rh.review.id in :reviewIds
    """)
    Set<Integer> findMyHelpfulIds(@Param("userId") Integer userId,
                                  @Param("reviewIds") Collection<Integer> reviewIds);

    Long countByReview_Id(Integer reviewId);

    Boolean existsByReview_IdAndUser_UserId(Integer reviewId, Integer userId);

    @Query("""
        SELECT rh.review.id AS reviewId, COUNT(rh) AS cnt
        FROM ReviewHelpful rh
        WHERE rh.review.id IN :reviewIds
        GROUP BY rh.review.id
    """)
    List<CountProjection> countByReviewIdsGroupBy(@Param("reviewIds") Collection<Integer> reviewIds);

    interface CountProjection {
        Integer getReviewId();
        long getCnt();
    }

    Page<ReviewHelpful> findByUser_UserId(Integer userId, Pageable pageable);

    @Query("""
        select count(rh)
        from ReviewHelpful rh
        where rh.review.user.userId = :userId
    """)
    long countAllHelpfulReceivedByUser(@Param("userId") Integer userId);
}
