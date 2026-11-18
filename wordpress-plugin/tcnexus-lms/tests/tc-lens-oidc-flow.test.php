<?php
if ( 'cli' !== PHP_SAPI ) exit;
require '/var/www/html/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/user.php';
require_once dirname( __DIR__ ) . '/includes/class-tcnexus-tradecheetah-auth.php';
function tc_auth_check( $ok, $label ) { if ( ! $ok ) throw new RuntimeException( $label ); }
$config = array( 'enabled' => true, 'client_secret' => 'simulation-secret', 'frontend_origin' => 'https://dev.tcnexus.tv' );
$original_ip = $_SERVER['REMOTE_ADDR'] ?? null;
$_SERVER['REMOTE_ADDR'] = 'oidc-cli-test-' . bin2hex( random_bytes( 12 ) );
$auth = new TCNexus_TradeCheetah_Auth( $config );
$private = openssl_pkey_new( array( 'private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA ) );
$public = openssl_pkey_get_details( $private );
$b64 = function ( $value ) { return rtrim( strtr( base64_encode( $value ), '+/', '-_' ), '=' ); };
$jwks = array( 'keys' => array( array( 'kty' => 'RSA', 'kid' => 'test-key', 'use' => 'sig', 'alg' => 'RS256', 'n' => $b64( $public['rsa']['n'] ), 'e' => $b64( $public['rsa']['e'] ) ) ) );
$claims = array(); $token_calls = 0; $mode = 'valid'; $transactions = array(); $expected_pkce = '';
$subject = 'local-test-' . wp_generate_password( 12, false, false );
$created = array();
$http = function ( $pre, $args, $url ) use ( &$claims, &$token_calls, &$mode, &$expected_pkce, $private, $jwks, $b64 ) {
	if ( false === strpos( $url, 'https://api.tradecheetah.com/_allauth/' ) ) return $pre;
	if ( str_ends_with( $url, 'openid-configuration' ) ) $body = array( 'issuer' => 'https://api.tradecheetah.com/_allauth', 'authorization_endpoint' => 'https://api.tradecheetah.com/_allauth/identity/o/authorize', 'token_endpoint' => 'https://api.tradecheetah.com/_allauth/identity/o/api/token', 'jwks_uri' => 'https://api.tradecheetah.com/_allauth/.well-known/jwks.json', 'code_challenge_methods_supported' => array( 'S256' ), 'id_token_signing_alg_values_supported' => array( 'RS256' ), 'token_endpoint_auth_methods_supported' => array( 'client_secret_basic' ) );
	elseif ( str_ends_with( $url, 'jwks.json' ) ) $body = $jwks;
	else {
		$token_calls++;
		tc_auth_check( 'Basic ' . base64_encode( 'tradecheetah-nexus:simulation-secret' ) === $args['headers']['Authorization'], 'Confidential credentials stay in server token request' );
		tc_auth_check( 'authorization_code' === $args['body']['grant_type'] && strlen( $args['body']['code_verifier'] ) >= 43, 'PKCE verifier sent' );
		tc_auth_check( $expected_pkce === $b64( hash( 'sha256', $args['body']['code_verifier'], true ) ), 'Token exchange uses original PKCE verifier' );
		$data = $claims;
		if ( 'expired' === $mode ) $data['exp'] = time() - 60;
		if ( 'issuer' === $mode ) $data['iss'] = 'https://evil.example';
		if ( 'audience' === $mode ) $data['aud'] = 'another-client';
		if ( 'nonce' === $mode ) $data['nonce'] = 'wrong';
		if ( 'missing-exp' === $mode ) unset( $data['exp'] );
		if ( 'missing-sub' === $mode ) unset( $data['sub'] );
		if ( 'azp' === $mode ) { $data['aud'] = array( 'tradecheetah-nexus', 'other' ); $data['azp'] = 'other'; }
		if ( 'at-hash' === $mode ) $data['at_hash'] = 'incorrect';
		if ( 'c-hash' === $mode ) $data['c_hash'] = 'incorrect';
		if ( 'future-iat' === $mode ) $data['iat'] = time() + 60;
		$header = $b64( json_encode( array( 'alg' => 'algorithm' === $mode ? 'HS256' : 'RS256', 'kid' => 'unknown-key' === $mode ? 'unknown' : 'test-key', 'typ' => 'JWT' ) ) );
		$payload = $b64( json_encode( $data ) );
		openssl_sign( "$header.$payload", $signature, $private, OPENSSL_ALGO_SHA256 );
		if ( 'signature' === $mode ) $signature = random_bytes( 256 );
		$body = array( 'token_type' => 'Bearer', 'access_token' => 'must-not-persist-access', 'refresh_token' => 'must-not-persist-refresh', 'id_token' => "$header.$payload." . $b64( $signature ) );
	}
	return array( 'response' => array( 'code' => 200 ), 'body' => json_encode( $body ), 'headers' => array() );
};
add_filter( 'pre_http_request', $http, 10, 3 );
function tc_auth_request( $params, $origin = 'https://dev.tcnexus.tv' ) { $r = new WP_REST_Request( 'POST' ); $r->set_header( 'Origin', $origin ); foreach ( $params as $k => $v ) $r->set_param( $k, $v ); return $r; }
$start = function () use ( $auth, &$claims, &$transactions, &$expected_pkce, $subject ) {
	$proof = bin2hex( random_bytes( 32 ) );
	$result = $auth->start( tc_auth_request( array( 'browser_challenge' => hash( 'sha256', $proof ) ) ) );
	tc_auth_check( ! is_wp_error( $result ), 'Start works with configured server' );
	parse_str( parse_url( $result->get_data()['authorization_url'], PHP_URL_QUERY ), $query );
	$expected_pkce = $query['code_challenge'];
	tc_auth_check( 'S256' === $query['code_challenge_method'] && 'openid profile email' === $query['scope'] && ! isset( $query['prompt'] ) && ! isset( $query['client_secret'] ), 'Authorization request policy' );
	tc_auth_check( 'https://dev.tcnexus.tv/tc-auth/callback' === $query['redirect_uri'], 'Exact SPA callback' );
	$claims = array( 'iss' => 'https://api.tradecheetah.com/_allauth', 'sub' => $subject, 'aud' => 'tradecheetah-nexus', 'nonce' => $query['nonce'], 'iat' => time(), 'exp' => time() + 300, 'email' => 'collision@example.invalid', 'email_verified' => false, 'name' => 'Local simulated learner' );
	$transactions[] = $query['state'];
	return array( 'code' => 'simulation-code', 'state' => $query['state'], 'browser_proof' => $proof );
};
try {
	$disabled = new TCNexus_TradeCheetah_Auth( array( 'enabled' => false ) );
	tc_auth_check( is_wp_error( $disabled->start( tc_auth_request( array() ) ) ), 'Disabled start fails closed' );
	tc_auth_check( is_wp_error( $auth->start( tc_auth_request( array( 'browser_challenge' => str_repeat( 'a', 64 ) ), 'https://evil.example' ) ) ), 'Untrusted browser origin rejected' );
	$existing = wp_insert_user( array( 'user_login' => $subject . '-existing', 'user_pass' => wp_generate_password( 32 ), 'user_email' => 'collision@example.invalid', 'role' => 'subscriber' ) );
	tc_auth_check( ! is_wp_error( $existing ), 'Isolated email collision fixture' ); $created[] = $existing;
	$input = $start(); $wrong = $input; $wrong['browser_proof'] = str_repeat( 'b', 64 );
	tc_auth_check( is_wp_error( $auth->exchange( tc_auth_request( $wrong ) ) ) && 0 === $token_calls, 'Wrong browser proof rejected before token exchange' );
	$success = $auth->exchange( tc_auth_request( $input ) );
	tc_auth_check( ! is_wp_error( $success ), 'Signed token login succeeds' ); $data = $success->get_data(); $created[] = $data['user_id'];
	tc_auth_check( $data['user_id'] !== $existing && TCNexus_Membership::get_user_id_from_token( $data['token'] ) === $data['user_id'], 'Subject login cannot take over matching email' );
	tc_auth_check( '' === get_userdata( $data['user_id'] )->user_email, 'Unverified email cannot enable WordPress password reset' );
	tc_auth_check( ! user_can( $data['user_id'], 'manage_options' ), 'Provider claims cannot create admin' );
	tc_auth_check( false === strpos( json_encode( get_user_meta( $data['user_id'] ) ), 'must-not-persist' ), 'Provider tokens never retained' );
	tc_auth_check( is_wp_error( $auth->exchange( tc_auth_request( $input ) ) ), 'Callback cannot replay' );
	TCNexus_Membership::set_user_tier( $data['user_id'], 'paid' );
	$again = $auth->exchange( tc_auth_request( $start() ) )->get_data();
	tc_auth_check( $data['user_id'] === $again['user_id'] && 'paid' === TCNexus_Membership::get_user_tier( $again['user_id'] ), 'Returning subject keeps identity and paid access' );
	foreach ( array( 'expired', 'issuer', 'audience', 'nonce', 'signature', 'missing-exp', 'missing-sub', 'azp', 'at-hash', 'c-hash', 'future-iat', 'algorithm', 'unknown-key' ) as $mode ) {
		tc_auth_check( is_wp_error( $auth->exchange( tc_auth_request( $start() ) ) ), 'Reject invalid signed response: ' . $mode );
	}
	$mode = 'valid'; $input = $start();
	$expired_key = 'tcnexus_oidc_' . hash( 'sha256', $input['state'] );
	$expired_state = get_option( $expired_key ); $expired_state['expires'] = time() - 1; update_option( $expired_key, $expired_state );
	tc_auth_check( is_wp_error( $auth->exchange( tc_auth_request( $input ) ) ), 'Expired state rejected' );
	$mode = 'valid'; $input = $start(); $claims['sub'] .= '-another'; unset( $claims['email'] );
	$other = $auth->exchange( tc_auth_request( $input ) ); tc_auth_check( ! is_wp_error( $other ), 'Missing email allowed' ); $created[] = $other->get_data()['user_id'];
	tc_auth_check( $other->get_data()['user_id'] !== $data['user_id'], 'Different subjects remain separate' );
	echo "OIDC signed simulated start/callback, proof, PKCE, signature/claims, replay, email isolation and paid preservation pass.\n";
} finally {
	remove_filter( 'pre_http_request', $http, 10 );
	foreach ( array_unique( $created ) as $id ) wp_delete_user( $id );
	foreach ( $transactions as $state ) delete_option( 'tcnexus_oidc_' . hash( 'sha256', $state ) );
	foreach ( $transactions as $state ) wp_clear_scheduled_hook( 'tcnexus_oidc_cleanup', array( 'tcnexus_oidc_' . hash( 'sha256', $state ) ) );
	delete_transient( 'tc_oidc_rate_' . hash( 'sha256', $_SERVER['REMOTE_ADDR'] ) );
	if ( null === $original_ip ) unset( $_SERVER['REMOTE_ADDR'] ); else $_SERVER['REMOTE_ADDR'] = $original_ip;
}
