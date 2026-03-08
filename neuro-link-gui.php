<?php
/**
 * Plugin Name: Neuro Link GUI
 * Plugin URI:  https://github.com/jmail482/neuro-link
 * Description: Standalone dashboard for Neuro Link — tasks, provider health, metrics, web fetch tool.
 * Version:     1.0.0
 * Author:      jmail482
 * License:     GPL-2.0-or-later
 * Text Domain: neuro-link-gui
 *
 * @package NeuroLinkGUI
 */

defined( 'ABSPATH' ) || exit;

define( 'NLG_VERSION', '1.0.0' );
define( 'NLG_DIR',     plugin_dir_path( __FILE__ ) );
define( 'NLG_URL',     plugin_dir_url( __FILE__ ) );

// ── Admin menu ────────────────────────────────────────────────────────────────

add_action( 'admin_menu', 'nlg_register_menu' );
function nlg_register_menu(): void {
    add_menu_page(
        'Neuro Link GUI',
        'NL Dashboard',
        'manage_options',
        'neuro-link-gui',
        'nlg_render_page',
        'dashicons-networking',
        79
    );
}

// ── Render container ──────────────────────────────────────────────────────────

function nlg_render_page(): void {
    ?>
    <div class="wrap">
        <div id="nlg-root"></div>
    </div>
    <?php
}

// ── Enqueue assets ────────────────────────────────────────────────────────────

add_action( 'admin_enqueue_scripts', 'nlg_enqueue' );
function nlg_enqueue( string $hook ): void {
    if ( 'toplevel_page_neuro-link-gui' !== $hook ) return;

    wp_enqueue_style(
        'nlg-style',
        NLG_URL . 'assets/css/dashboard.css',
        [],
        NLG_VERSION
    );

    wp_enqueue_script(
        'nlg-app',
        NLG_URL . 'assets/js/dashboard.js',
        [],
        NLG_VERSION,
        true
    );

    wp_localize_script( 'nlg-app', 'NLG', [
        'api'   => esc_url_raw( rest_url( 'neuro-link/v1' ) ),
        'nonce' => wp_create_nonce( 'wp_rest' ),
    ] );
}
