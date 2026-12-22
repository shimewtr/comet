import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CustomStampManager } from '.';

function manager(isOpen: boolean) {
  return (
    <CustomStampManager
      isOpen={isOpen}
      onClose={vi.fn()}
      customStamps={[]}
      uploading={false}
      onDeleteStamp={vi.fn()}
      onUploadStamp={vi.fn()}
      uploadOnlyWithName="ねこ"
    />
  );
}

const nameInput = () =>
  screen.getByPlaceholderText<HTMLInputElement>('スタンプ名を入力');

describe('CustomStampManager', () => {
  afterEach(cleanup);

  it('fills the name again when the add dialog is reopened with the same word', () => {
    const { rerender } = render(manager(true));
    expect(nameInput().value).toBe('ねこ');

    fireEvent.change(nameInput(), { target: { value: '' } });
    rerender(manager(false));
    rerender(manager(true));

    expect(nameInput().value).toBe('ねこ');
  });
});
