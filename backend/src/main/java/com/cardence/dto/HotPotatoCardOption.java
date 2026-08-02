package com.cardence.dto;

import java.util.List;

public class HotPotatoCardOption {
    private Long cardId;
    private String frontText;
    private List<String> options;
    private String correctOption;

    public HotPotatoCardOption() {}

    public HotPotatoCardOption(Long cardId, String frontText, List<String> options, String correctOption) {
        this.cardId = cardId;
        this.frontText = frontText;
        this.options = options;
        this.correctOption = correctOption;
    }

    public Long getCardId() { return cardId; }
    public void setCardId(Long cardId) { this.cardId = cardId; }

    public String getFrontText() { return frontText; }
    public void setFrontText(String frontText) { this.frontText = frontText; }

    public List<String> getOptions() { return options; }
    public void setOptions(List<String> options) { this.options = options; }

    public String getCorrectOption() { return correctOption; }
    public void setCorrectOption(String correctOption) { this.correctOption = correctOption; }
}
