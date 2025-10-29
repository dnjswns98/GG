package com.gg.application.akinator.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "questions")
public class Questions {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) // SERIAL
    @Column(name = "question_id")
    private int id;

    @Column(name = "content", columnDefinition = "text")
    private String content;
}

