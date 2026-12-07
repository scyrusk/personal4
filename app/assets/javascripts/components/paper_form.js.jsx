// Admin form for adding and editing a paper (papers/new, papers/edit).
var PAPER_FORM_STATUSES = [
  { value: 'preprint', rendered: 'Pre-print' },
  { value: 'camera_ready', rendered: 'Camera-ready' },
  { value: 'published', rendered: 'Published' }
];

class PaperForm extends React.Component {
  constructor(props) {
    super(props);
    var p = props.paper || {};
    this.state = {
      title:            p.title || '',
      venue:            p.venue || '',
      selfOrder:        p.selfOrder != null ? String(p.selfOrder) : '',
      year:             p.year != null ? String(p.year) : '',
      authors:          (p.authors || []).map(function(a) { return a.name; }).join(', '),
      awards:           (p.awards || []).map(function(a) { return a.body; }).join(', '),
      // Default to the first option ('Conference'): the select renders it as
      // chosen, so the submitted value must match or backing_type saves as nil.
      type:             p.type != null ? p.type : '0',
      status:           p.status || 'published',
      thumbnail:        null,
      pdf:              null,
      downloads:        p.downloads != null ? String(p.downloads) : '',
      slides:           null,
      html_slides_url:  p.html_slides_url || '',
      html_paper_url:   p.html_paper_url || '',
      arxiv_url:        p.arxiv_url || '',
      doi:              p.doi || '',
      bibtex:           p.bibtex || '',
      presentation_url: p.presentation_url || '',
      project_page_url: p.project_page_url || '',
      video_url:        p.video_url || '',
      summary:          p.summary || '',
      tweets:           p.tweets || '',
      tags:             p.tags || '',
      featured:         !!p.featured
    };
    this._handleSubmit = this._handleSubmit.bind(this);
    this._set = this._set.bind(this);
  }

  _set(field) {
    var self = this;
    return function(value) {
      var update = {};
      update[field] = value;
      self.setState(update);
    };
  }

  _handleSubmit(e) {
    e.preventDefault();
    var s = this.state;
    var fields = {
      title:            s.title,
      venue:            s.venue,
      year:             s.year,
      self_order:       s.selfOrder,
      authors:          s.authors,
      awards:           s.awards,
      backing_type:     s.type,
      status:           s.status,
      downloads:        s.downloads,
      html_slides_url:  s.html_slides_url,
      html_paper_url:   s.html_paper_url,
      arxiv_url:        s.arxiv_url,
      doi:              s.doi,
      bibtex:           s.bibtex,
      presentation_url: s.presentation_url,
      project_page_url: s.project_page_url,
      video_url:        s.video_url,
      summary:          s.summary,
      tweets:           s.tweets,
      tags:             s.tags,
      featured:         s.featured
    };

    // Multipart, with files as real file parts. Base64-in-urlencoded-body
    // uploads exceed rack's 4MB parse cap (rack >= 2.2.14) and 400.
    var data = new FormData();
    Object.keys(fields).forEach(function(key) {
      data.append('paper[' + key + ']', fields[key]);
    });
    [['thumbnail', s.thumbnail], ['pdf', s.pdf], ['slides', s.slides]].forEach(function(entry) {
      if (entry[1]) data.append('paper[' + entry[0] + ']', entry[1]);
    });

    $.ajax({
      url: this.props.url,
      dataType: 'json',
      type: this.props.action,
      data: data,
      processData: false,
      contentType: false,
      success: function(data) { window.location.href = "/"; }.bind(this),
      error: function(xhr, status, err) { console.error(this.props.url, status, err.toString()); }.bind(this)
    });

    return false;
  }

  _paperTypeOptions() {
    return [
      { value: 0, "rendered": "Conference" },
      { value: 1, "rendered": "Journal" },
      { value: 2, "rendered": "Workshop" }
    ];
  }

  _statusOptions() {
    return PAPER_FORM_STATUSES;
  }

  render() {
    var s = this.state;
    return (
      <form className="paper-form form-horizontal" onSubmit={this._handleSubmit} encType="multipart/form-data">
        <InputField name="Title"         type="text"   value={s.title}            onChange={this._set('title')} />
        <InputField name="Venue"         type="text"   value={s.venue}            onChange={this._set('venue')} />
        {/* Pre-print → paper: switch Status to Published and fill in Venue */}
        <SelectField name="Status" options={this._statusOptions()} value={s.status} onChange={this._set('status')} />
        <InputField name="arXiv URL"     type="text"   value={s.arxiv_url}        onChange={this._set('arxiv_url')} />
        <InputField name="Self Order"    type="number" value={s.selfOrder}        onChange={this._set('selfOrder')} />
        <InputField name="Year"          type="number" value={s.year}             onChange={this._set('year')} />
        <InputField name="Authors"       type="text"   value={s.authors}          onChange={this._set('authors')} />
        <InputField name="Awards"        type="text"   value={s.awards}           onChange={this._set('awards')} />
        <SelectField name="Type" options={this._paperTypeOptions()} value={s.type} onChange={this._set('type')} />
        <FileField name="Thumbnail" onChange={this._set('thumbnail')} />
        <FileField name="PDF"       onChange={this._set('pdf')} />
        <FileField name="Slides"    onChange={this._set('slides')} />
        <InputField name="HTML Slides"     type="text" value={s.html_slides_url}  onChange={this._set('html_slides_url')} />
        <InputField name="HTML Paper"      type="text" value={s.html_paper_url}   onChange={this._set('html_paper_url')} />
        <InputField name="DOI"             type="text" value={s.doi}              onChange={this._set('doi')} />
        <InputField name="BibTeX"          type="text" value={s.bibtex}           onChange={this._set('bibtex')} />
        <InputField name="Presentation URL" type="text" value={s.presentation_url} onChange={this._set('presentation_url')} />
        <InputField name="Project Page URL" type="text" value={s.project_page_url} onChange={this._set('project_page_url')} />
        <InputField name="Video URL"       type="text" value={s.video_url}        onChange={this._set('video_url')} />
        <InputField name="Tweet URL"       type="text" value={s.tweets}           onChange={this._set('tweets')} />
        <InputField name="Tags"            type="text" value={s.tags}             onChange={this._set('tags')} />
        <Checkbox name="Featured" label="Featured" checked={s.featured} onChange={this._set('featured')} />
        <InputField name="Summary"         type="text" value={s.summary}          onChange={this._set('summary')} />
        <InputField name="Downloads"       type="number" value={s.downloads}      onChange={this._set('downloads')} />
        <SubmitButton/>
      </form>
    );
  }
}
