-- Authentication
INSERT INTO users (id, email, password_hash) VALUES (:id, :email, :password_hash);
SELECT id, email, password_hash FROM users WHERE email = :email;
INSERT INTO sessions (token, user_id, expires_at) VALUES (:token, :user_id, :expires_at);
SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token = :token AND sessions.expires_at > CURRENT_TIMESTAMP;

-- Provider and model management
INSERT INTO providers (id, name, base_url, api_key_ciphertext, enabled) VALUES (:id, :name, :base_url, :api_key_ciphertext, :enabled);
UPDATE providers SET name = :name, base_url = :base_url, api_key_ciphertext = :api_key_ciphertext, enabled = :enabled WHERE id = :id;
SELECT id, name, base_url, api_key_ciphertext IS NOT NULL AS has_api_key, enabled, created_at FROM providers ORDER BY created_at DESC;
INSERT INTO models (id, provider_id, name, context_window, input_price_per_million, output_price_per_million, enabled) VALUES (:id, :provider_id, :name, :context_window, :input_price, :output_price, :enabled);
SELECT models.*, providers.name AS provider_name FROM models JOIN providers ON providers.id = models.provider_id WHERE models.enabled = TRUE AND providers.enabled = TRUE;

-- Site API keys and gateway calls
INSERT INTO api_keys (id, user_id, name, public_key, secret_hash) VALUES (:id, :user_id, :name, :public_key, :secret_hash);
SELECT id, user_id, name, public_key, enabled, created_at FROM api_keys WHERE user_id = :user_id ORDER BY created_at DESC;
SELECT id, user_id, enabled FROM api_keys WHERE secret_hash = :secret_hash AND enabled = TRUE;
INSERT INTO requests (id, user_id, api_key_id, provider_id, model_id, status, prompt_tokens, completion_tokens, total_tokens) VALUES (:id, :user_id, :api_key_id, :provider_id, :model_id, :status, :prompt_tokens, :completion_tokens, :total_tokens);
SELECT * FROM requests WHERE user_id = :user_id ORDER BY created_at DESC LIMIT 25;
