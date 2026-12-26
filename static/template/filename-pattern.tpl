<div class="filename-settings">
    <label class="form-field" for="filename-style">
        <span>{{t('composer.filename_style')}}</span>
        <select id="filename-style" class="form-control admin-control" autocomplete="off">
            <option value="default">{{t('composer.filename_default')}}</option>
            <option value="channel-title">{{t('composer.filename_channel')}}</option>
            <option value="date-title">{{t('composer.filename_date')}}</option>
            <option value="custom">{{t('naming.custom')}}</option>
        </select>
    </label>
    <div id="filename-extras" hidden>
        <label class="form-field" for="filename-prefix">
            <span>{{t('naming.prefix')}}</span>
            <input id="filename-prefix" type="text" class="form-control admin-control"
                   autocomplete="off" placeholder="{{t('naming.prefix_example')}}" aria-describedby="filename-error">
        </label>
        <label class="form-field" for="filename-separator">
            <span>{{t('naming.separator')}}</span>
            <select id="filename-separator" class="form-control admin-control" autocomplete="off">
                <option value=" - ">{{t('naming.dash')}}</option>
                <option value="_">{{t('naming.underscore')}}</option>
                <option value=" ">{{t('naming.space')}}</option>
                <option value=".">{{t('naming.dot')}}</option>
                <option value="">{{t('naming.none')}}</option>
            </select>
        </label>
    </div>
</div>
<label class="form-field" for="filename-title">
    <span>{{t('composer.filename_title')}}</span>
    <input id="filename-title" type="text" maxlength="80" class="form-control admin-control" autocomplete="off" placeholder="{{t('composer.filename_original')}}">
    <small>{{t('composer.filename_hint')}}</small>
</label>
<section id="filename-builder" aria-labelledby="filename-preview-heading" hidden>
    <div class="filename-sample">
        <div>
            <strong id="filename-preview-heading">{{t('naming.preview')}}</strong>
            <button type="button" id="filename-reset">{{t('naming.reset')}}</button>
        </div>
        <output id="filename-preview" aria-labelledby="filename-preview-heading" aria-live="polite" aria-atomic="true" dir="ltr"><bdi></bdi><span>__Extractor_ID.ext</span></output>
        <p id="filename-error" role="alert" hidden></p>
        <small>{{t('naming.suffix')}}</small>
    </div>
    <div>
        <strong id="filename-order-heading">{{t('naming.order')}}</strong>
        <ol id="filename-order" aria-labelledby="filename-order-heading"></ol>
    </div>
    <div>
        <strong id="filename-add-heading">{{t('naming.add')}}</strong>
        <div id="filename-add" role="group" aria-labelledby="filename-add-heading"></div>
    </div>
</section>
