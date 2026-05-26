package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mitendra05/pass_gen/internal/crypto"
)

type AIHandler struct {
	AnthropicKey string
}

func NewAIHandler(key string) *AIHandler {
	return &AIHandler{AnthropicKey: key}
}

type AIRequest struct {
	Prompt string `json:"prompt" binding:"required"`
}

type PasswordAuditRequest struct {
	Passwords []string `json:"passwords"`
}

func (h *AIHandler) AnalyzePassword(c *gin.Context) {
	var req struct {
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	score := crypto.ScorePassword(req.Password)

	if h.AnthropicKey == "" {
		c.JSON(http.StatusOK, gin.H{
			"score":       score,
			"level":       scoreLevel(score),
			"suggestions": defaultSuggestions(req.Password),
		})
		return
	}

	prompt := fmt.Sprintf(`Analyze this password's security (DO NOT store it, just analyze pattern):
Length: %d, Has uppercase: %v, Has digits: %v, Has symbols: %v
Strength score: %d/100

Provide a JSON response with:
- "level": "weak"|"fair"|"strong"|"excellent"
- "suggestions": array of 2-3 specific improvement tips
- "estimated_crack_time": human readable estimate
Keep it brief and actionable.`, len(req.Password), containsUpper(req.Password),
		containsDigit(req.Password), containsSymbol(req.Password), score)

	analysis, err := h.callAnthropic(prompt)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"score":       score,
			"level":       scoreLevel(score),
			"suggestions": defaultSuggestions(req.Password),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"score":    score,
		"analysis": analysis,
	})
}

func (h *AIHandler) SmartCategorize(c *gin.Context) {
	var req struct {
		Title string `json:"title" binding:"required"`
		URL   string `json:"url"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if h.AnthropicKey == "" {
		c.JSON(http.StatusOK, gin.H{"category": "password", "tags": []string{}})
		return
	}

	prompt := fmt.Sprintf(`Given a password entry titled "%s" with URL "%s", suggest:
1. category: one of "password", "card", "note", "wifi"
2. tags: up to 3 relevant tags (e.g., "social", "banking", "work", "shopping")
Respond with JSON only: {"category": "...", "tags": ["..."]}`, req.Title, req.URL)

	result, err := h.callAnthropic(prompt)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"category": "password", "tags": []string{}})
		return
	}

	c.JSON(http.StatusOK, gin.H{"result": result})
}

func (h *AIHandler) SecurityTip(c *gin.Context) {
	if h.AnthropicKey == "" {
		tips := []string{
			"Use a unique password for each account.",
			"Enable two-factor authentication where available.",
			"Avoid using personal information in passwords.",
			"Change passwords for critical accounts every 6 months.",
		}
		c.JSON(http.StatusOK, gin.H{"tip": tips[0]})
		return
	}

	prompt := "Give one short, practical password security tip in under 2 sentences. Be specific and actionable."
	tip, err := h.callAnthropic(prompt)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"tip": "Use unique passwords for every account and store them in a password manager."})
		return
	}

	c.JSON(http.StatusOK, gin.H{"tip": tip})
}

func (h *AIHandler) callAnthropic(prompt string) (string, error) {
	payload := map[string]interface{}{
		"model":      "claude-haiku-4-5-20251001",
		"max_tokens": 256,
		"messages": []map[string]string{
			{"role": "user", "content": prompt},
		},
	}

	body, _ := json.Marshal(payload)
	req, err := http.NewRequest("POST", "https://api.anthropic.com/v1/messages", bytes.NewReader(body))
	if err != nil {
		return "", err
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", h.AnthropicKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	var result map[string]interface{}
	if err := json.Unmarshal(respBody, &result); err != nil {
		return "", err
	}

	content, ok := result["content"].([]interface{})
	if !ok || len(content) == 0 {
		return "", fmt.Errorf("empty response")
	}

	block, ok := content[0].(map[string]interface{})
	if !ok {
		return "", fmt.Errorf("invalid content")
	}

	text, _ := block["text"].(string)
	return text, nil
}

func scoreLevel(score int) string {
	switch {
	case score >= 80:
		return "excellent"
	case score >= 60:
		return "strong"
	case score >= 40:
		return "fair"
	default:
		return "weak"
	}
}

func defaultSuggestions(pwd string) []string {
	var tips []string
	if len(pwd) < 12 {
		tips = append(tips, "Use at least 12 characters")
	}
	if !containsUpper(pwd) {
		tips = append(tips, "Add uppercase letters")
	}
	if !containsSymbol(pwd) {
		tips = append(tips, "Include special characters like !@#$")
	}
	if len(tips) == 0 {
		tips = append(tips, "Great password! Consider using a passphrase for even better security.")
	}
	return tips
}

func containsUpper(s string) bool {
	for _, c := range s {
		if c >= 'A' && c <= 'Z' {
			return true
		}
	}
	return false
}

func containsDigit(s string) bool {
	for _, c := range s {
		if c >= '0' && c <= '9' {
			return true
		}
	}
	return false
}

func containsSymbol(s string) bool {
	for _, c := range s {
		if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')) {
			return true
		}
	}
	return false
}
