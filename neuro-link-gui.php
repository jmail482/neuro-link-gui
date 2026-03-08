<?php
/**
 * Plugin Name: Neuro Link GUI
 * Plugin URI:  https://github.com/jmail482/neuro-link
 * Description: Dashboard for Neuro Link — tasks, provider health, metrics, web fetch, adaptive module, Zapier.
 * Version:     1.2.0
 * Author:      jmail482
 * License:     GPL-2.0-or-later
 * Text Domain: neuro-link-gui
 * @package NeuroLinkGUI
 */

defined( 'ABSPATH' ) || exit;

define( 'NLG_VERSION', '1.2.0' );
define( 'NLG_URL',     plugin_dir_url( __FILE__ ) );

add_action( 'admin_menu', function() {
    add_menu_page( 'Neuro Link GUI', 'NL Dashboard', 'manage_options',
        'neuro-link-gui', fn() => print('<div class="wrap"><div id="nlg-root"></div></div>'),
        'dashicons-networking', 79 );
} );

add_action( 'admin_enqueue_scripts', function( $hook ) {
    if ( 'toplevel_page_neuro-link-gui' !== $hook ) return;

    wp_enqueue_style( 'nlg-style', NLG_URL . 'assets/css/dashboard.css', [], NLG_VERSION );

    wp_enqueue_script( 'nlg-app',      NLG_URL . 'assets/js/dashboard.js',    [], NLG_VERSION, true );
    wp_enqueue_script( 'nlg-adaptive', NLG_URL . 'assets/js/adaptive-tab.js', ['nlg-app'], NLG_VERSION, true );
    wp_enqueue_script( 'nlg-zapier',   NLG_URL . 'assets/js/zapier-tab.js',   ['nlg-app'], NLG_VERSION, true );

    wp_localize_script( 'nlg-app', 'NLG', [
        'api'   => esc_url_raw( rest_url( 'neuro-link/v1' ) ),
        'nonce' => wp_create_nonce( 'wp_rest' ),
        'ver'   => NLG_VERSION,
    ] );
} );
