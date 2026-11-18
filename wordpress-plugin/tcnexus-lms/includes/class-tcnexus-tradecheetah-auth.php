<?php
/** TradeCheetah authorization-code adapter. Disabled until explicitly configured. */
class TCNexus_TradeCheetah_Auth {
	const ISSUER = 'https://api.tradecheetah.com/_allauth';
	const CLIENT = 'tradecheetah-nexus';
	private $config;

	public function __construct( $config = null ) {
		$this->config = $config ?? array(
			'enabled' => defined( 'TCNEXUS_TC_OIDC_ENABLED' ) && true === TCNEXUS_TC_OIDC_ENABLED,
			'client_secret' => defined( 'TCNEXUS_TC_OIDC_CLIENT_SECRET' ) ? TCNEXUS_TC_OIDC_CLIENT_SECRET : '',
			'frontend_origin' => defined( 'TCNEXUS_TC_OIDC_FRONTEND_ORIGIN' ) ? TCNEXUS_TC_OIDC_FRONTEND_ORIGIN : 'https://dev.tcnexus.tv',
		);
	}

	public static function register_routes() {
		$auth = new self();
		foreach ( array( 'settings' => 'GET', 'start' => 'POST', 'exchange' => 'POST' ) as $action => $method ) {
			register_rest_route( 'tcnexus/v1', '/tc-auth/' . $action, array(
				'methods' => $method, 'callback' => array( $auth, $action ), 'permission_callback' => '__return_true',
			) );
		}
		add_filter( 'rest_post_dispatch', function ( $response, $server, $request ) {
			if ( 0 === strpos( $request->get_route(), '/tcnexus/v1/tc-auth/' ) ) {
				$response->header( 'Cache-Control', 'no-store, private' );
				$response->header( 'Pragma', 'no-cache' );
			}
			return $response;
		}, 10, 3 );
	}

	private function enabled() {
		$origin = $this->config['frontend_origin'] ?? '';
		$local = in_array( wp_get_environment_type(), array( 'local', 'development' ), true ) &&
			in_array( $origin, array( 'http://127.0.0.1:4200', 'http://localhost:4200' ), true );
		return PHP_VERSION_ID >= 80000 && extension_loaded( 'openssl' ) && true === ( $this->config['enabled'] ?? false ) &&
			is_string( $this->config['client_secret'] ?? null ) && '' !== trim( $this->config['client_secret'] ) &&
			( 'https://dev.tcnexus.tv' === $origin || $local );
	}

	private function response( $data ) {
		$response = new WP_REST_Response( $data );
		$response->header( 'Cache-Control', 'no-store, private' );
		$response->header( 'Pragma', 'no-cache' );
		return $response;
	}
	private function error() { return new WP_Error( 'tc_auth_failed', 'TradeCheetah sign-in could not be completed. Please start again.', array( 'status' => 400 ) ); }
	private function browser_allowed( $request ) { return $this->enabled() && $request->get_header( 'Origin' ) === $this->config['frontend_origin']; }
	public function settings() { return $this->response( array( 'enabled' => $this->enabled(), 'callback_url' => $this->enabled() ? $this->config['frontend_origin'] . '/tc-auth/callback' : null ) ); }

	private function json_request( $url, $args = array() ) {
		$result = wp_safe_remote_request( $url, array_merge( array( 'timeout' => 15, 'redirection' => 0, 'limit_response_size' => 262144, 'headers' => array( 'Accept' => 'application/json' ) ), $args ) );
		if ( is_wp_error( $result ) || 200 !== wp_remote_retrieve_response_code( $result ) ) throw new RuntimeException( 'Provider request failed' );
		$data = json_decode( wp_remote_retrieve_body( $result ), true, 32, JSON_THROW_ON_ERROR );
		if ( ! is_array( $data ) ) throw new RuntimeException( 'Invalid provider document' );
		return $data;
	}
	private function discovery() {
		$d = $this->json_request( self::ISSUER . '/.well-known/openid-configuration' );
		$expected = array( 'issuer' => self::ISSUER, 'authorization_endpoint' => self::ISSUER . '/identity/o/authorize', 'token_endpoint' => self::ISSUER . '/identity/o/api/token', 'jwks_uri' => self::ISSUER . '/.well-known/jwks.json' );
		foreach ( $expected as $key => $value ) if ( ( $d[ $key ] ?? null ) !== $value ) throw new RuntimeException( 'Unexpected provider endpoint' );
		foreach ( array( 'code_challenge_methods_supported' => 'S256', 'id_token_signing_alg_values_supported' => 'RS256', 'token_endpoint_auth_methods_supported' => 'client_secret_basic' ) as $key => $value ) {
			if ( ! in_array( $value, $d[ $key ] ?? array(), true ) ) throw new RuntimeException( 'Unsupported provider configuration' );
		}
		return $d;
	}
	private static function random_url() { return rtrim( strtr( base64_encode( random_bytes( 32 ) ), '+/', '-_' ), '=' ); }
	public static function cleanup( $key ) { if ( is_string( $key ) && preg_match( '/^tcnexus_oidc_(?:lock_)?[a-f0-9]{64}$/D', $key ) ) delete_option( $key ); }

	public function start( $request ) {
		if ( ! $this->browser_allowed( $request ) ) return $this->error();
		$challenge = $request->get_param( 'browser_challenge' );
		if ( ! is_string( $challenge ) || ! preg_match( '/^[a-f0-9]{64}$/D', $challenge ) ) return $this->error();
		// Public login starts are bounded per network address, without trusting proxy headers.
		$rate_key = 'tc_oidc_rate_' . hash( 'sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown' );
		$count = (int) get_transient( $rate_key );
		if ( $count >= 30 ) return $this->error();
		set_transient( $rate_key, $count + 1, 60 );
		try {
			$d = $this->discovery();
			$state = bin2hex( random_bytes( 32 ) ); $nonce = self::random_url(); $verifier = self::random_url();
			$key = 'tcnexus_oidc_' . hash( 'sha256', $state );
			$transaction = array( 'expires' => time() + 300, 'challenge' => $challenge, 'nonce' => $nonce, 'verifier' => $verifier );
			if ( ! add_option( $key, $transaction, '', false ) ) throw new RuntimeException( 'State unavailable' );
			wp_schedule_single_event( time() + 310, 'tcnexus_oidc_cleanup', array( $key ) );
			$query = array( 'client_id' => self::CLIENT, 'redirect_uri' => $this->config['frontend_origin'] . '/tc-auth/callback', 'response_type' => 'code', 'scope' => 'openid profile email', 'state' => $state, 'nonce' => $nonce, 'code_challenge' => rtrim( strtr( base64_encode( hash( 'sha256', $verifier, true ) ), '+/', '-_' ), '=' ), 'code_challenge_method' => 'S256' );
			return $this->response( array( 'authorization_url' => $d['authorization_endpoint'] . '?' . http_build_query( $query, '', '&', PHP_QUERY_RFC3986 ), 'state' => $state ) );
		} catch ( Throwable $e ) { return $this->error(); }
	}

	public function exchange( $request ) {
		if ( ! $this->browser_allowed( $request ) ) return $this->error();
		$state = $request->get_param( 'state' ); $proof = $request->get_param( 'browser_proof' ); $code = $request->get_param( 'code' );
		if ( ! is_string( $state ) || ! preg_match( '/^[a-f0-9]{64}$/D', $state ) || ! is_string( $proof ) || ! preg_match( '/^[a-f0-9]{64}$/D', $proof ) || ! is_string( $code ) || '' === $code || strlen( $code ) > 4096 ) return $this->error();
		$key = 'tcnexus_oidc_' . hash( 'sha256', $state );
		$transaction = get_option( $key );
		if ( ! is_array( $transaction ) || $transaction['expires'] < time() || ! hash_equals( $transaction['challenge'], hash( 'sha256', $proof ) ) ) return $this->error();
		// Compare-and-delete is atomic across PHP workers: a state can be exchanged once.
		global $wpdb;
		if ( 1 !== $wpdb->delete( $wpdb->options, array( 'option_name' => $key, 'option_value' => maybe_serialize( $transaction ) ) ) ) return $this->error();
		wp_cache_delete( $key, 'options' );
		wp_clear_scheduled_hook( 'tcnexus_oidc_cleanup', array( $key ) );
		try {
			$d = $this->discovery();
			$tokens = $this->json_request( $d['token_endpoint'], array( 'method' => 'POST', 'headers' => array( 'Accept' => 'application/json', 'Authorization' => 'Basic ' . base64_encode( rawurlencode( self::CLIENT ) . ':' . rawurlencode( $this->config['client_secret'] ) ) ), 'body' => array( 'grant_type' => 'authorization_code', 'code' => $code, 'redirect_uri' => $this->config['frontend_origin'] . '/tc-auth/callback', 'code_verifier' => $transaction['verifier'] ) ) );
			if ( ! is_string( $tokens['id_token'] ?? null ) || strlen( $tokens['id_token'] ) > 32768 || 0 !== strcasecmp( $tokens['token_type'] ?? '', 'Bearer' ) ) throw new RuntimeException( 'Invalid token response' );
			$claims = $this->validate_identity( $tokens['id_token'], $transaction['nonce'], $this->json_request( $d['jwks_uri'] ) );
			if ( isset( $claims['at_hash'] ) ) {
				if ( ! is_string( $tokens['access_token'] ?? null ) || ! is_string( $claims['at_hash'] ) ||
					! hash_equals( rtrim( strtr( base64_encode( substr( hash( 'sha256', $tokens['access_token'], true ), 0, 16 ) ), '+/', '-_' ), '=' ), $claims['at_hash'] ) ) throw new RuntimeException( 'Access token hash mismatch' );
			}
			if ( isset( $claims['c_hash'] ) && ( ! is_string( $claims['c_hash'] ) || ! hash_equals( rtrim( strtr( base64_encode( substr( hash( 'sha256', $code, true ), 0, 16 ) ), '+/', '-_' ), '=' ), $claims['c_hash'] ) ) ) throw new RuntimeException( 'Code hash mismatch' );
			// Provider access/refresh/ID tokens live only in this request; none is saved or returned.
			unset( $tokens );
			$user_id = $this->user_for_identity( $claims );
			$token = get_user_meta( $user_id, 'tcnexus_api_token', true );
			if ( ! $token ) { $token = wp_generate_password( 40, false, false ); update_user_meta( $user_id, 'tcnexus_api_token', $token ); }
			return $this->response( array( 'success' => true, 'token' => $token, 'user_id' => (int) $user_id, 'email' => is_string( $claims['email'] ?? null ) ? sanitize_email( $claims['email'] ) : '', 'viewer_tier' => TCNexus_Membership::get_user_tier( $user_id ) ) );
		} catch ( Throwable $e ) { return $this->error(); }
	}

	private function validate_identity( $token, $nonce, $jwks ) {
		spl_autoload_register( array( __CLASS__, 'autoload_jwt' ) );
		$keys = array_filter( $jwks['keys'] ?? array(), function ( $key ) { return 'RSA' === ( $key['kty'] ?? null ) && 'RS256' === ( $key['alg'] ?? 'RS256' ) && 'sig' === ( $key['use'] ?? 'sig' ) && ( ! isset( $key['key_ops'] ) || in_array( 'verify', $key['key_ops'], true ) ); } );
		$claims = (array) \TCNexusVendor\JWT\JWT::decode( $token, \TCNexusVendor\JWT\JWK::parseKeySet( array( 'keys' => array_values( $keys ) ), 'RS256' ) );
		$aud = $claims['aud'] ?? null;
		$aud_ok = $aud === self::CLIENT || ( is_array( $aud ) && in_array( self::CLIENT, $aud, true ) );
		if ( ( $claims['iss'] ?? null ) !== self::ISSUER || ! $aud_ok || ! is_string( $claims['sub'] ?? null ) || '' === $claims['sub'] || strlen( $claims['sub'] ) > 255 || ! is_string( $claims['nonce'] ?? null ) || ! hash_equals( $nonce, $claims['nonce'] ) || ! is_int( $claims['exp'] ?? null ) || $claims['exp'] <= time() || ! is_int( $claims['iat'] ?? null ) || $claims['iat'] > time() || $claims['iat'] < time() - 600 || ( is_array( $aud ) && count( $aud ) > 1 && ( $claims['azp'] ?? null ) !== self::CLIENT ) || ( isset( $claims['azp'] ) && $claims['azp'] !== self::CLIENT ) ) throw new RuntimeException( 'Invalid identity claims' );
		return $claims;
	}
	public static function autoload_jwt( $class ) {
		$prefix = 'TCNexusVendor\\JWT\\';
		if ( 0 !== strpos( $class, $prefix ) ) return;
		$name = substr( $class, strlen( $prefix ) );
		if ( preg_match( '/^[A-Za-z]+$/D', $name ) ) {
			$file = dirname( __DIR__ ) . '/vendor/php-jwt/src/' . $name . '.php';
			if ( is_file( $file ) ) require_once $file;
		}
	}
	private function user_for_identity( $claims ) {
		$identity = hash( 'sha256', wp_json_encode( array( $claims['iss'], $claims['sub'] ) ) );
		$login = 'tc_' . substr( $identity, 0, 48 );
		// WordPress user_login is indexed but not uniquely constrained: serialize provisioning.
		$lock = 'tcnexus_oidc_lock_' . $identity;
		if ( ! add_option( $lock, time(), '', false ) ) throw new RuntimeException( 'Account sign-in already in progress' );
		wp_schedule_single_event( time() + 310, 'tcnexus_oidc_cleanup', array( $lock ) );
		try {
		$user = get_user_by( 'login', $login );
		if ( ! $user ) {
			$id = wp_insert_user( array( 'user_login' => $login, 'user_pass' => wp_generate_password( 64, true, true ), 'user_email' => '', 'display_name' => sanitize_text_field( $claims['name'] ?? $claims['preferred_username'] ?? 'TradeCheetah learner' ), 'role' => 'subscriber' ) );
			if ( is_wp_error( $id ) ) throw new RuntimeException( 'Account unavailable' );
			update_user_meta( $id, 'tcnexus_tc_identity', $identity );
			TCNexus_Membership::set_user_tier( $id, 'registered' );
			$user = get_userdata( $id );
		}
		if ( ! $user || get_user_meta( $user->ID, 'tcnexus_tc_identity', true ) !== $identity || user_can( $user, 'manage_options' ) ) throw new RuntimeException( 'Identity mismatch' );
		// Provision the existing Nexus session under the same lock to avoid competing first logins.
		if ( ! get_user_meta( $user->ID, 'tcnexus_api_token', true ) ) update_user_meta( $user->ID, 'tcnexus_api_token', wp_generate_password( 40, false, false ) );
		return (int) $user->ID;
		} finally { delete_option( $lock ); wp_clear_scheduled_hook( 'tcnexus_oidc_cleanup', array( $lock ) ); }
	}
}
