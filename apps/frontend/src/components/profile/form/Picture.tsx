'use client';

import { PortalContext } from '@/components/me/AppPortalContext';
import { Avatar } from '@/components/ui/avatar';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { getGravatarSizedUrl } from '@/utils/format/gravatar';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@filigran/design-system';
import { EditIcon } from '@filigran/icon';
import React, { useContext, useRef, useState } from 'react';

// Displayed size of the profile picture in px: keep it in step with the size-24 of its wrapper.
const PROFILE_PICTURE_SIZE = 96;

interface ProfileFormPictureProps {
  onSubmit: (files: (File | null)[]) => void;
}

export const ProfileFormPicture = ({ onSubmit }: ProfileFormPictureProps) => {
  const t = useTranslate();
  const { me } = useContext(PortalContext);
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // Both names are nullable: with neither, the alt names no one rather than reading "Avatar of ".
  const userName = [me?.first_name, me?.last_name].filter(Boolean).join(' ');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (preview) {
        // If there is already a preview, we need to revoke the object URL to avoid memory leaks
        URL.revokeObjectURL(preview);
      }
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = () => {
    if (selectedFile) {
      if (preview) {
        // Revoke the object URL to avoid memory leaks
        URL.revokeObjectURL(preview);
      }
      onSubmit([selectedFile]);
      setSelectedFile(null);
      setPreview(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('ProfilePage.Picture')}</CardTitle>
      </CardHeader>
      <CardContent clamp={0}>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg, image/png, image/gif, image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        <div
          {...analyticsId('account_picture_select')}
          className="size-24 cursor-pointer"
          onClick={() => inputRef.current?.click()}>
          {/* The stored URL (with its cache-buster), not the optimiser copy: the user sees a new
              picture at once, while the optimised views catch up within the backend cache lifetime. */}
          <Avatar
            src={getGravatarSizedUrl(
              preview || me?.picture || undefined,
              PROFILE_PICTURE_SIZE
            )}
            alt={
              userName
                ? t('ProfilePage.AvatarAlt', { name: userName })
                : t('ProfilePage.AvatarAltWithoutName')
            }
            size={PROFILE_PICTURE_SIZE}
            loading="eager"
          />
        </div>
      </CardContent>
      <CardFooter>
        <Button
          {...analyticsId('account_picture_select')}
          priority="tertiary"
          aria-label={t('Utils.Edit')}
          className="ml-2"
          startIcon={<EditIcon className="h-4 w-4" />}
          onClick={() => inputRef.current?.click()}>
          {t('Utils.Edit')}
        </Button>
        <Button
          {...analyticsId('account_picture_upload')}
          aria-label={t('ProfilePage.UpdatePicture')}
          onClick={handleSubmit}>
          {t('Utils.Update')}
        </Button>
      </CardFooter>
    </Card>
  );
};
