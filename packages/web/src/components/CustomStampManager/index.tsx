import { useState } from 'react';
import type { Stamp } from '@comet/shared';
import { ManageDialog } from '../StampPicker/ManageDialog';
import { UploadDialog } from '../StampPicker/UploadDialog';

interface CustomStampManagerProps {
  isOpen: boolean;
  onClose: () => void;
  customStamps: Stamp[];
  uploading: boolean;
  onDeleteStamp: (stampId: string) => Promise<void>;
  onUploadStamp: (file: File, name: string) => Promise<void>;
  /**
   * 一覧を経ずに追加画面だけを開く（スタンプ欄の「＋ カスタムスタンプを追加」から）。
   * 渡した言葉を名前欄に入れておき、追加・キャンセルしたらそのまま閉じる
   */
  uploadOnlyWithName?: string | null;
}

/**
 * カスタムスタンプの一覧・削除・追加をまとめたダイアログ群。
 * ヘッダーの「…」メニューから開く（スタンプ欄の検索からは追加画面だけを開く）。API 呼び出しは useCustomStamps に任せ、ここは確認と結果表示だけを持つ
 */
export function CustomStampManager({
  isOpen,
  onClose,
  customStamps,
  uploading,
  onDeleteStamp,
  onUploadStamp,
  uploadOnlyWithName = null,
}: CustomStampManagerProps) {
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const isUploadOnly = uploadOnlyWithName !== null;
  const closeUploadDialog = () => {
    setShowUploadDialog(false);
    if (isUploadOnly) onClose();
  };

  const handleDelete = async (stampId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!confirm('このスタンプを削除しますか？')) return;

    try {
      await onDeleteStamp(stampId);
    } catch (error) {
      console.error('Failed to delete stamp:', error);
      const message = error instanceof Error ? error.message : '不明なエラー';
      alert(`削除に失敗しました: ${message}`);
    }
  };

  const handleUpload = async (file: File, name: string) => {
    try {
      await onUploadStamp(file, name);
      // 一覧から開いたときは一覧に戻って、登録されたことを確かめられるようにする
      closeUploadDialog();
      alert('スタンプをアップロードしました！');
    } catch (error) {
      console.error('Upload error:', error);
      alert(
        error instanceof Error ? error.message : 'アップロードに失敗しました'
      );
    }
  };

  return (
    <>
      <ManageDialog
        isOpen={isOpen && !isUploadOnly && !showUploadDialog}
        stamps={customStamps}
        onClose={onClose}
        onDeleteStamp={handleDelete}
        onOpenUploadDialog={() => setShowUploadDialog(true)}
      />
      {/* 開いているあいだだけ描画する。開くたびに作り直すので、同じ言葉で開き直しても名前欄に入る */}
      {isOpen && (isUploadOnly || showUploadDialog) && (
        <UploadDialog
          isOpen
          onClose={closeUploadDialog}
          initialName={uploadOnlyWithName ?? ''}
          onUpload={handleUpload}
          uploading={uploading}
        />
      )}
    </>
  );
}
