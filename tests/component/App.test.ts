import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import App from '../../src/App.svelte';

// M1 の雛形確認用。M4 で一覧画面のテストに置き換える
describe('雛形', () => {
  it('アプリ名を見出しとして表示する', () => {
    render(App);
    expect(screen.getByRole('heading', { level: 1, name: 'Since' })).toBeInTheDocument();
  });
});
