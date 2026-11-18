<?php
// Standalone WordPress option, sanitization, and rendering harness.
define( 'ABSPATH', __DIR__ );
define( 'TCNEXUS_LMS_URL', 'https://example.test/wp-content/plugins/tcnexus-lms/' );
function sanitize_textarea_field( $value ) { return trim( strip_tags( $value ) ); }
function sanitize_text_field( $value ) { return trim( strip_tags( $value ) ); }
function sanitize_key( $value ) { return preg_replace('/[^a-z0-9_]/', '', strtolower($value)); }
function esc_url_raw( $value, $protocols = null ) { return preg_match('#^https?://#i', $value) ? $value : ''; }
function get_option( $name, $default = false ) { return $GLOBALS['options'][$name] ?? $default; }
function update_option( $name, $value ) { $GLOBALS['options'][$name] = $value; }
function admin_url( $path ) { return 'https://example.test/wp-admin/' . $path; }
function wp_create_nonce( $action ) { return 'test-nonce'; }
function wp_json_encode( $value, $flags = 0 ) { return json_encode( $value, $flags ); }
function esc_attr( $value ) { return htmlspecialchars( $value, ENT_QUOTES ); }
function current_user_can( $capability ) { return $GLOBALS['allow_save'] ?? true; }
function wp_verify_nonce( $nonce, $action ) { return 'test-nonce' === $nonce; }
function wp_unslash( $value ) { return $value; }
function wp_die( $message ) { throw new RuntimeException( $message ); }
function wp_safe_redirect( $url ) { throw new LogicException( 'redirect:' . $url ); }
function absint( $value ) { return abs( (int) $value ); }
function check( $value, $message ) { if (!$value) { throw new Exception($message); } }
require __DIR__ . '/../includes/class-tcnexus-registration-settings.php';
$defaults = TCNexus_Popup_Editor::defaults();
check($defaults['offerOpacity'] === 85, 'Wrong default overlay');
$test = TCNexus_Popup_Editor::normalize(array('heading'=>'<b>Saved title</b>', 'image'=>'javascript:alert(1)', 'offerOpacity'=>900, 'width'=>2, 'shine'=>'invalid', 'shimmer'=>'false', 'episodes'=>23, 'unknown'=>'bad'));
check($test['heading'] === 'Saved title', 'Copy not sanitized');
check($test['image'] === $defaults['image'], 'Unsafe image accepted');
check($test['offerOpacity'] === 100 && $test['width'] === 320, 'Invalid size or opacity accepted');
check($test['shine'] === $defaults['shine'] && $test['shimmer'] === false, 'Color or boolean invalid');
check(!isset($test['unknown']), 'Unknown key accepted');
check($test['episodes'] === 23, 'Configured episode count lost');
$GLOBALS['options'][TCNexus_Registration_Settings::OPTION_NAME] = array('editor'=>$test, 'final_free'=>array('heading'=>'Retired'));
$saved = TCNexus_Registration_Settings::get_public_settings();
check(!isset($saved['final_free']), 'Retired popup still exposed');
check($saved['editor'] === $test, 'Saved settings did not round trip');
ob_start(); TCNexus_Popup_Editor::render($test); $html = html_entity_decode(ob_get_clean(), ENT_QUOTES);
check(strpos($html, '__TCN_POPUP_CONFIG__') === false, 'Editor config not injected');
check(strpos($html, 'test-nonce') !== false, 'Save nonce missing');
check(strpos($html, 'Saved title') !== false, 'Saved copy not rendered');
echo "Popup settings sanitization, defaults, round trip, retired-popup removal and rendering passed.\n";

$GLOBALS['options'][TCNexus_Registration_Settings::PAID_MEMBERSHIP_OPTION_NAME] = array('heading'=>'Existing pricing');
$_POST = array('_wpnonce'=>'test-nonce', 'popup_editor'=>json_encode(array('heading'=>'Saved via form', 'annual'=>44, 'image'=>'https://example.test/new.png')));
try { TCNexus_Registration_Settings::handle_save(); } catch (LogicException $e) { check(strpos($e->getMessage(),'redirect:')===0,'Save did not redirect'); }
check(TCNexus_Registration_Settings::get_public_settings()['editor']['heading']==='Saved via form','Form save lost copy');
check(TCNexus_Registration_Settings::get_public_settings()['editor']['annual']===44,'Form save lost discount');
check($GLOBALS['options'][TCNexus_Registration_Settings::PAID_MEMBERSHIP_OPTION_NAME]['heading']==='Existing pricing','Editor save overwrote pricing');
$before=$GLOBALS['options']; $_POST['_wpnonce']='invalid';
try { TCNexus_Registration_Settings::handle_save(); throw new Exception('Invalid nonce accepted'); } catch (RuntimeException $e) {}
check($before===$GLOBALS['options'],'Invalid request changed options');
$_POST['_wpnonce']='test-nonce'; $GLOBALS['allow_save']=false;
try { TCNexus_Registration_Settings::handle_save(); throw new Exception('Unauthorized save accepted'); } catch (RuntimeException $e) {}
check($before===$GLOBALS['options'],'Unauthorized save changed options');
echo "Form save, pricing preservation, nonce and authorization checks passed.\n";
