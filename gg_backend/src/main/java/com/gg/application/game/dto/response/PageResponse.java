package com.gg.application.game.dto.response;

import org.springframework.data.domain.Page;

public class PageResponse<T> {
    public final Object content;
    public final int page;
    public final int size;
    public final long totalElements;
    public final int totalPages;
    public final boolean hasNext;
    public final boolean hasPrevious;
    public final String sort;
    public final String order;

    private PageResponse(Page<T> p, String sort, String order) {
        this.content = p.getContent();
        this.page = p.getNumber();
        this.size = p.getSize();
        this.totalElements = p.getTotalElements();
        this.totalPages = p.getTotalPages();
        this.hasNext = p.hasNext();
        this.hasPrevious = p.hasPrevious();
        this.sort = sort;
        this.order = order;
    }

    public static <T> PageResponse<T> of(Page<T> p, String sort, String order) {
        return new PageResponse<>(p,
                (sort == null || sort.isBlank()) ? "averagePlaytime2weeks" : sort,
                (order == null || order.isBlank()) ? "desc" : order
        );
    }
}
